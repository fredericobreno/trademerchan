import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { AuditService } from '../../core/audit/audit.service.js';
import { requireContext } from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { businessRule, forbidden } from '../../core/graphql/errors.js';
import { MailService } from '../../core/mail/mail.service.js';
import { hashToken, newOpaqueToken } from '../auth/crypto.js';
import { SessionService } from '../auth/session.service.js';
import { TenantsService } from './tenants.service.js';

export const ACCESS_CODE_TTL_MS = 60 * 1000;

/**
 * The SUPER_ADMIN opens a tenant through a link on the tenant subdomain that
 * carries a single-use code; the subdomain trades it for a session.
 */
@Injectable()
export class TenantAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenants: TenantsService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  async open(tenantId: string) {
    const { actor } = requireContext();
    if (actor?.kind !== 'platform') throw forbidden();
    const tenant = await this.tenants.get(tenantId);
    if (tenant.status === 'SUSPENDED') {
      throw businessRule('Reative a empresa antes de abri-la.');
    }
    const { token, tokenHash } = newOpaqueToken();
    await this.prisma.db.tenantAccessCode.create({
      data: {
        codeHash: tokenHash,
        platformUserId: actor.userId,
        tenantId,
        expiresAt: new Date(Date.now() + ACCESS_CODE_TTL_MS),
      },
    });
    return {
      url: this.mail.appUrl(
        tenant.subdomain,
        `/acesso-plataforma?code=${encodeURIComponent(token)}`,
      ),
    };
  }

  async exchange(code: string, res: Response) {
    const { tenantId, platform } = requireContext();
    if (platform || !tenantId) throw forbidden();
    const row = await this.prisma.db.tenantAccessCode.findUnique({
      where: { codeHash: hashToken(code) },
    });
    if (
      !row ||
      row.tenantId !== tenantId ||
      row.usedAt ||
      row.expiresAt.getTime() <= Date.now()
    ) {
      throw businessRule('Link de acesso inválido ou expirado.');
    }
    await this.prisma.db.tenantAccessCode.update({
      where: { id: row.id },
      data: { usedAt: new Date() },
    });
    const platformUser = await this.prisma.base.platformUser.findUnique({
      where: { id: row.platformUserId },
      select: { name: true },
    });
    const ctx = requireContext();
    ctx.actor = {
      kind: 'user',
      userId: row.platformUserId,
      name: `${platformUser?.name ?? 'Plataforma'} (plataforma)`,
      branchId: null,
      role: 'SUPER_ADMIN',
      platformUser: true,
    };
    await this.audit.record({
      action: 'tenant.open',
      entityType: 'Tenant',
      entityId: tenantId,
      summary: 'O super admin entrou na empresa',
    });
    return this.sessions.startPlatformInTenant(
      row.platformUserId,
      tenantId,
      res,
    );
  }
}
