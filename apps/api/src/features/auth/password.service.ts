import { Injectable } from '@nestjs/common';
import { AuditService } from '../../core/audit/audit.service.js';
import { requireContext } from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { AppError, unauthenticated } from '../../core/graphql/errors.js';
import { MailService } from '../../core/mail/mail.service.js';
import {
  firstAccessMail,
  passwordResetMail,
} from '../../core/mail/templates.js';
import { currentUser } from './access.service.js';
import {
  hashPassword,
  hashToken,
  newOpaqueToken,
  verifyPassword,
} from './crypto.js';
import { SessionService } from './session.service.js';

export const RESET_TTL_MS = 60 * 60 * 1000;
export const FIRST_ACCESS_TTL_MS = 72 * 60 * 60 * 1000;

type Purpose = 'FIRST_ACCESS' | 'RESET';

const invalidLink = () =>
  new AppError(
    'BUSINESS_RULE',
    'Este link é inválido ou expirou. Peça um novo em "Esqueci a senha".',
  );

@Injectable()
export class PasswordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  /** Single-use link. Issuing a new one invalidates the previous ones. */
  async issue(userId: string, purpose: Purpose) {
    const { tenantId } = requireContext();
    if (!tenantId) throw new Error('issue() needs a tenant');
    const user = await this.prisma.db.user.findUniqueOrThrow({
      where: { id: userId },
    });
    const now = new Date();
    await this.prisma.db.passwordToken.updateMany({
      where: { userId, usedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    const { token, tokenHash } = newOpaqueToken();
    const ttl = purpose === 'RESET' ? RESET_TTL_MS : FIRST_ACCESS_TTL_MS;
    await this.prisma.db.passwordToken.create({
      data: {
        userId,
        tokenHash,
        purpose,
        expiresAt: new Date(now.getTime() + ttl),
      },
    });
    const branding = await this.mail.brandingFor(tenantId);
    const url = this.mail.appUrl(
      branding.subdomain,
      `/definir-senha?token=${encodeURIComponent(token)}`,
    );
    const content =
      purpose === 'RESET'
        ? passwordResetMail(branding, user.name, url)
        : firstAccessMail(branding, user.name, url);
    this.mail.send(user.email, content, branding.appName);
    return token;
  }

  async requestReset(email: string) {
    const user = await this.prisma.db.user.findFirst({
      where: { email: email.trim().toLowerCase(), active: true },
      select: { id: true },
    });
    if (user) await this.issue(user.id, 'RESET');
    return true;
  }

  private async find(token: string) {
    return this.prisma.db.passwordToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { select: { active: true } } },
    });
  }

  async status(token: string) {
    const row = await this.find(token);
    if (!row?.user.active) return { status: 'INVALID', purpose: null };
    if (row.usedAt) return { status: 'USED', purpose: row.purpose };
    if (row.revokedAt || row.expiresAt.getTime() <= Date.now()) {
      return { status: 'EXPIRED', purpose: row.purpose };
    }
    return { status: 'VALID', purpose: row.purpose };
  }

  async setPassword(token: string, password: string) {
    const row = await this.find(token);
    if (
      !row?.user.active ||
      row.usedAt ||
      row.revokedAt ||
      row.expiresAt.getTime() <= Date.now()
    ) {
      throw invalidLink();
    }
    const now = new Date();
    await this.prisma.db.passwordToken.update({
      where: { id: row.id },
      data: { usedAt: now },
    });
    await this.prisma.db.user.update({
      where: { id: row.userId },
      data: {
        passwordHash: await hashPassword(password),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
    await this.sessions.revokeUserSessions([row.userId]);
    await this.audit.record({
      action:
        row.purpose === 'RESET' ? 'user.passwordReset' : 'user.firstAccess',
      entityType: 'User',
      entityId: row.userId,
      summary:
        row.purpose === 'RESET'
          ? 'Redefiniu a senha pelo link'
          : 'Definiu a senha do primeiro acesso',
    });
    return true;
  }

  async change(currentPassword: string, newPassword: string) {
    const actor = currentUser();
    if (actor.platformUser) throw unauthenticated();
    const user = await this.prisma.db.user.findUniqueOrThrow({
      where: { id: actor.userId },
    });
    if (
      !user.passwordHash ||
      !(await verifyPassword(user.passwordHash, currentPassword))
    ) {
      throw new AppError('VALIDATION_FAILED', 'Senha atual incorreta.', {
        fields: [
          { path: 'currentPassword', message: 'Senha atual incorreta.' },
        ],
      });
    }
    await this.prisma.db.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword) },
    });
    await this.audit.record({
      action: 'user.passwordChange',
      entityType: 'User',
      entityId: user.id,
      summary: 'Trocou a própria senha',
    });
    return true;
  }
}
