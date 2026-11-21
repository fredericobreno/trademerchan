import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { Role } from 'shared';
import { requireContext } from '../../core/context/request-context.js';
import {
  CommitAndThrow,
  PrismaService,
} from '../../core/database/prisma.service.js';
import {
  AppError,
  forbidden,
  unauthenticated,
} from '../../core/graphql/errors.js';
import { AccessService } from './access.service.js';
import {
  hashToken,
  newOpaqueToken,
  spendVerifyTime,
  verifyPassword,
} from './crypto.js';
import { ACCESS_TOKEN_TTL_SECONDS, signAccessToken } from './jwt.js';
import { enterableBranchIds } from './roles.js';

export const REFRESH_COOKIE = 'rt';
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A rotated refresh token is still accepted for 30 s (two tabs refreshing). */
export const REFRESH_GRACE_MS = 30 * 1000;
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCK_MS = 5 * 60 * 1000;

export type AuthPayload = { accessToken: string; expiresIn: number };

type Subject =
  | { kind: 'user'; userId: string; branchId: string | null }
  | {
      kind: 'platform';
      userId: string;
      tenantId: string | null;
      branchId: string | null;
    };

const invalidCredentials = () =>
  new AppError('UNAUTHENTICATED', 'E-mail ou senha inválidos.', {
    reason: 'INVALID_CREDENTIALS',
  });

const lockedMessage = (until: Date) => {
  const minutes = Math.max(
    1,
    Math.ceil((until.getTime() - Date.now()) / 60_000),
  );
  return new AppError(
    'UNAUTHENTICATED',
    `Muitas tentativas erradas. Tente de novo em ${minutes} min.`,
    { reason: 'LOCKED' },
  );
};

type LoginAccount = {
  id: string;
  passwordHash: string | null;
  failedLoginCount: number;
  lockedUntil: Date | null;
};

@Injectable()
export class SessionService {
  private readonly secure: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    config: ConfigService,
  ) {
    this.secure = config.get('NODE_ENV') === 'production';
  }

  // ---------- login ----------

  async login(email: string, password: string, res: Response) {
    const ctx = requireContext();
    const normalized = email.trim().toLowerCase();
    if (ctx.platform) {
      const user = await this.prisma.base.platformUser.findUnique({
        where: { email: normalized },
      });
      await this.checkPassword(user, password, (data) =>
        this.prisma.base.platformUser.update({ where: { id: user?.id }, data }),
      );
      if (!user) throw invalidCredentials();
      return this.start(
        { kind: 'platform', userId: user.id, tenantId: null, branchId: null },
        res,
      );
    }
    if (!ctx.tenantId) throw forbidden('Acesse pelo endereço da sua empresa.');

    const user = await this.prisma.db.user.findFirst({
      where: { email: normalized },
      include: {
        memberships: { include: { branch: { select: { active: true } } } },
      },
    });
    await this.checkPassword(user, password, (data) =>
      this.prisma.db.user.update({ where: { id: user?.id }, data }),
    );
    if (!user) throw invalidCredentials();
    if (!user.active) {
      throw new AppError('UNAUTHENTICATED', 'Sua conta está desativada.', {
        reason: 'INACTIVE',
      });
    }
    const branches = enterableBranchIds({
      isAdmin: user.isAdmin,
      memberships: user.memberships.map((m) => ({
        branchId: m.branchId,
        role: m.role as Role,
        branchActive: m.branch.active,
      })),
    });
    if (!user.isAdmin && branches.length === 0) {
      throw new AppError(
        'UNAUTHENTICATED',
        'Você não tem acesso a nenhuma filial ativa.',
        { reason: 'NO_BRANCH' },
      );
    }
    // One branch: straight in. More than one: the user picks. ADMIN: company.
    const branchId =
      !user.isAdmin && branches.length === 1 ? (branches[0] ?? null) : null;
    return this.start({ kind: 'user', userId: user.id, branchId }, res);
  }

  /**
   * Verifies the password, counting wrong attempts. The counter is committed
   * even though the login fails.
   */
  private async checkPassword(
    account: LoginAccount | null,
    password: string,
    update: (data: {
      failedLoginCount: number;
      lockedUntil: Date | null;
    }) => Promise<unknown>,
  ) {
    if (!account?.passwordHash) {
      await spendVerifyTime(password);
      throw invalidCredentials();
    }
    if (account.lockedUntil && account.lockedUntil.getTime() > Date.now()) {
      throw lockedMessage(account.lockedUntil);
    }
    if (await verifyPassword(account.passwordHash, password)) {
      if (account.failedLoginCount > 0 || account.lockedUntil) {
        await update({ failedLoginCount: 0, lockedUntil: null });
      }
      return;
    }
    const attempts = account.failedLoginCount + 1;
    if (attempts >= MAX_LOGIN_ATTEMPTS) {
      const until = new Date(Date.now() + LOCK_MS);
      await update({ failedLoginCount: 0, lockedUntil: until });
      throw new CommitAndThrow(lockedMessage(until));
    }
    await update({ failedLoginCount: attempts, lockedUntil: null });
    throw new CommitAndThrow(invalidCredentials());
  }

  // ---------- refresh / logout / branch ----------

  async refresh(req: Request, res: Response): Promise<AuthPayload> {
    const found = await this.findRefresh(req);
    if (!found) {
      this.clearCookie(res);
      throw unauthenticated();
    }
    const { row, kind } = found;
    const now = Date.now();
    if (row.revokedAt || row.expiresAt.getTime() <= now) {
      this.clearCookie(res);
      throw unauthenticated();
    }
    const subject = this.subjectOf(kind, row);
    if (row.replacedAt) {
      if (now - row.replacedAt.getTime() <= REFRESH_GRACE_MS) {
        // Another tab already rotated it: hand out an access token only.
        return this.accessFor(subject);
      }
      // Reuse after the grace window: the token leaked. End the session.
      await this.revokeFamily(kind, row.familyId);
      this.clearCookie(res);
      throw new CommitAndThrow(unauthenticated());
    }
    await this.ensureStillAllowed(subject, kind, row.familyId, res);
    await this.markReplaced(kind, row.id);
    return this.start(subject, res, row.familyId);
  }

  async logout(req: Request, res: Response) {
    const found = await this.findRefresh(req);
    if (found) await this.revokeFamily(found.kind, found.row.familyId);
    this.clearCookie(res);
    return true;
  }

  /** Switches branch (null = company context) and issues a new token. */
  async selectBranch(branchId: string | null, req: Request, res: Response) {
    const ctx = requireContext();
    const actor = ctx.actor;
    if (actor?.kind !== 'user') throw unauthenticated();
    if (actor.platformUser) {
      if (
        branchId &&
        !(await this.prisma.db.branch.count({ where: { id: branchId } }))
      ) {
        throw forbidden('Filial não encontrada.');
      }
    } else {
      const { role } = await this.access.currentRole(actor.userId, branchId);
      if (branchId === null) {
        if (role !== 'ADMIN')
          throw forbidden('Só o ADMIN acessa o contexto da empresa.');
      } else if (!role) {
        throw forbidden('Você não tem acesso a esta filial.');
      }
    }
    const found = await this.findRefresh(req);
    if (found) await this.markReplaced(found.kind, found.row.id);
    const subject: Subject = actor.platformUser
      ? {
          kind: 'platform',
          userId: actor.userId,
          tenantId: ctx.tenantId,
          branchId,
        }
      : { kind: 'user', userId: actor.userId, branchId };
    return this.start(subject, res, found?.row.familyId);
  }

  /** Starts a session for a SUPER_ADMIN inside a tenant (access code). */
  startPlatformInTenant(userId: string, tenantId: string, res: Response) {
    return this.start(
      { kind: 'platform', userId, tenantId, branchId: null },
      res,
    );
  }

  // ---------- helpers ----------

  private async start(
    subject: Subject,
    res: Response,
    familyId: string = randomUUID(),
  ) {
    const { token, tokenHash } = newOpaqueToken();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
    if (subject.kind === 'user') {
      await this.prisma.db.refreshToken.create({
        data: {
          userId: subject.userId,
          tokenHash,
          familyId,
          branchId: subject.branchId,
          expiresAt,
        },
      });
    } else {
      await this.prisma.base.platformRefreshToken.create({
        data: {
          userId: subject.userId,
          tenantId: subject.tenantId,
          tokenHash,
          familyId,
          branchId: subject.branchId,
          expiresAt,
        },
      });
    }
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.secure,
      path: '/graphql',
      maxAge: REFRESH_TTL_MS,
    });
    return this.accessFor(subject);
  }

  private async accessFor(subject: Subject): Promise<AuthPayload> {
    const ctx = requireContext();
    let role: Role | null;
    if (subject.kind === 'platform') role = 'SUPER_ADMIN';
    else
      role = (await this.access.currentRole(subject.userId, subject.branchId))
        .role;
    const accessToken = await signAccessToken(this.access.secret, {
      sub: subject.userId,
      kind: subject.kind,
      tenantId: subject.kind === 'platform' ? subject.tenantId : ctx.tenantId,
      branchId: subject.branchId,
      role,
    });
    return { accessToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
  }

  private subjectOf(
    kind: 'user' | 'platform',
    row: { userId: string; branchId: string | null; tenantId?: string | null },
  ): Subject {
    return kind === 'user'
      ? { kind, userId: row.userId, branchId: row.branchId }
      : {
          kind,
          userId: row.userId,
          tenantId: row.tenantId ?? null,
          branchId: row.branchId,
        };
  }

  private async ensureStillAllowed(
    subject: Subject,
    kind: 'user' | 'platform',
    familyId: string,
    res: Response,
  ) {
    if (subject.kind !== 'user') return;
    const { active, role } = await this.access.currentRole(
      subject.userId,
      subject.branchId,
    );
    if (active && (role || !subject.branchId)) return;
    await this.revokeFamily(kind, familyId);
    this.clearCookie(res);
    throw new CommitAndThrow(
      unauthenticated(
        active
          ? 'Você não tem mais acesso a esta filial.'
          : 'Sua conta está desativada.',
      ),
    );
  }

  private async findRefresh(req: Request) {
    const token = (req.cookies as Record<string, string> | undefined)?.[
      REFRESH_COOKIE
    ];
    if (!token) return null;
    const tokenHash = hashToken(token);
    const ctx = requireContext();
    if (!ctx.platform && ctx.tenantId) {
      const row = await this.prisma.db.refreshToken.findUnique({
        where: { tokenHash },
      });
      if (row) return { kind: 'user' as const, row };
    }
    const row = await this.prisma.base.platformRefreshToken.findUnique({
      where: { tokenHash },
    });
    if (row && row.tenantId === (ctx.platform ? null : ctx.tenantId)) {
      return { kind: 'platform' as const, row };
    }
    return null;
  }

  private markReplaced(kind: 'user' | 'platform', id: string) {
    const data = { replacedAt: new Date() };
    return kind === 'user'
      ? this.prisma.db.refreshToken.update({ where: { id }, data })
      : this.prisma.base.platformRefreshToken.update({ where: { id }, data });
  }

  private revokeFamily(kind: 'user' | 'platform', familyId: string) {
    const args = {
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    };
    return kind === 'user'
      ? this.prisma.db.refreshToken.updateMany(args)
      : this.prisma.base.platformRefreshToken.updateMany(args);
  }

  /** Ends every session of these users (deactivation, password change). */
  revokeUserSessions(userIds: string[]) {
    return this.prisma.db.refreshToken.updateMany({
      where: { userId: { in: userIds }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private clearCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE, { path: '/graphql' });
  }
}
