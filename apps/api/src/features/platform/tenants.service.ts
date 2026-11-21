import { Injectable } from '@nestjs/common';
import { AuditService } from '../../core/audit/audit.service.js';
import { isUniqueViolation } from '../../core/crud/codes.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { conflict, notFound } from '../../core/graphql/errors.js';
import { SessionService } from '../auth/session.service.js';
import { TenantHooks } from './tenant-hooks.js';

type TenantFields = {
  legalName: string;
  tradeName: string;
  cnpj: string;
};

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly hooks: TenantHooks,
    private readonly sessions: SessionService,
  ) {}

  list(search?: string | null) {
    const term = search?.trim();
    return this.prisma.base.tenant.findMany({
      where: {
        deletedAt: null,
        ...(term
          ? {
              OR: [
                { tradeName: { contains: term, mode: 'insensitive' } },
                { legalName: { contains: term, mode: 'insensitive' } },
                { subdomain: { contains: term.toLowerCase() } },
                { cnpj: { contains: term.replace(/\D/g, '') || term } },
              ],
            }
          : {}),
      },
      orderBy: { tradeName: 'asc' },
    });
  }

  async get(id: string) {
    const tenant = await this.prisma.base.tenant.findFirst({
      where: { id, deletedAt: null },
    });
    if (!tenant) throw notFound('Empresa não encontrada.');
    return tenant;
  }

  async create(input: TenantFields & { subdomain: string }) {
    // Deleted tenants keep their subdomain: it is never reused.
    const taken = await this.prisma.base.tenant.count({
      where: { subdomain: input.subdomain },
    });
    if (taken) {
      throw conflict('Subdomínio já usado por outra empresa.', {
        field: 'subdomain',
      });
    }
    let tenant: Awaited<ReturnType<typeof this.get>>;
    try {
      tenant = await this.prisma.db.tenant.create({
        data: { ...input, appName: input.tradeName },
      });
    } catch (error) {
      if (isUniqueViolation(error, 'subdomain')) {
        throw conflict('Subdomínio já usado por outra empresa.', {
          field: 'subdomain',
        });
      }
      throw error;
    }
    await this.prisma.withTenant(tenant.id, async () => {
      await this.hooks.runCreated(tenant.id);
      await this.audit.record({
        action: 'tenant.create',
        entityType: 'Tenant',
        entityId: tenant.id,
        summary: `Criou a empresa ${tenant.tradeName} (${tenant.subdomain})`,
        after: input,
      });
    });
    return tenant;
  }

  async update(input: TenantFields & { id: string }) {
    const before = await this.get(input.id);
    const { id, ...data } = input;
    const tenant = await this.prisma.db.tenant.update({ where: { id }, data });
    await this.prisma.withTenant(id, () =>
      this.audit.record({
        action: 'tenant.update',
        entityType: 'Tenant',
        entityId: id,
        summary: `Alterou os dados da empresa ${tenant.tradeName}`,
        before: {
          legalName: before.legalName,
          tradeName: before.tradeName,
          cnpj: before.cnpj,
        },
        after: data,
      }),
    );
    return tenant;
  }

  async setStatus(id: string, status: 'ACTIVE' | 'SUSPENDED') {
    await this.get(id);
    const tenant = await this.prisma.db.tenant.update({
      where: { id },
      data: { status },
    });
    await this.prisma.withTenant(id, async () => {
      if (status === 'SUSPENDED') {
        // Nobody keeps a session in a suspended tenant.
        await this.prisma.db.refreshToken.updateMany({
          where: { revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record({
        action: status === 'SUSPENDED' ? 'tenant.suspend' : 'tenant.reactivate',
        entityType: 'Tenant',
        entityId: id,
        summary: `${status === 'SUSPENDED' ? 'Suspendeu' : 'Reativou'} a empresa ${tenant.tradeName}`,
      });
    });
    return tenant;
  }

  async remove(id: string) {
    const tenant = await this.get(id);
    await this.prisma.withTenant(id, async () => {
      await this.prisma.db.refreshToken.updateMany({
        where: { revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        action: 'tenant.delete',
        entityType: 'Tenant',
        entityId: id,
        summary: `Excluiu a empresa ${tenant.tradeName}`,
      });
    });
    await this.prisma.db.tenant.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return true;
  }

  /** Revokes sessions of users of a tenant (used by ADMIN deactivation). */
  revokeSessions(userIds: string[]) {
    return this.sessions.revokeUserSessions(userIds);
  }
}
