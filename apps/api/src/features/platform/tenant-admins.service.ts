import { Injectable } from '@nestjs/common';
import { AuditService } from '../../core/audit/audit.service.js';
import { nextCode, withUniqueCode } from '../../core/crud/codes.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { businessRule, conflict, notFound } from '../../core/graphql/errors.js';
import { PasswordService } from '../auth/password.service.js';
import { SessionService } from '../auth/session.service.js';
import { TenantsService } from './tenants.service.js';

type AdminFields = { name: string; email: string; cpf: string };

const ADMIN_SELECT = {
  id: true,
  code: true,
  name: true,
  email: true,
  cpf: true,
  active: true,
} as const;

/** The SUPER_ADMIN manages the ADMINs of each tenant. */
@Injectable()
export class TenantAdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly tenants: TenantsService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {}

  list(tenantId: string) {
    return this.prisma.withTenant(tenantId, () =>
      this.prisma.db.user.findMany({
        where: { isAdmin: true },
        orderBy: { code: 'asc' },
        select: ADMIN_SELECT,
      }),
    );
  }

  private async assertEmailFree(email: string, exceptUserId?: string) {
    const other = await this.prisma.db.user.findFirst({
      where: { email, ...(exceptUserId ? { id: { not: exceptUserId } } : {}) },
      select: { id: true },
    });
    if (other) {
      throw conflict('Já existe um usuário com este e-mail na empresa.', {
        field: 'email',
      });
    }
  }

  async create(tenantId: string, input: AdminFields) {
    await this.tenants.get(tenantId);
    return this.prisma.withTenant(tenantId, async () => {
      await this.assertEmailFree(input.email);
      const code = await nextCode(this.prisma.db, 'users');
      const admin = await withUniqueCode(() =>
        this.prisma.db.user.create({
          data: { ...input, code, isAdmin: true },
          select: ADMIN_SELECT,
        }),
      );
      await this.passwords.issue(admin.id, 'FIRST_ACCESS');
      await this.audit.record({
        action: 'user.create',
        entityType: 'User',
        entityId: admin.id,
        summary: `Criou o ADMIN ${admin.name}`,
        after: input,
      });
      return admin;
    });
  }

  async update(tenantId: string, userId: string, input: AdminFields) {
    await this.tenants.get(tenantId);
    return this.prisma.withTenant(tenantId, async () => {
      const before = await this.findAdmin(userId);
      await this.assertEmailFree(input.email, userId);
      const admin = await this.prisma.db.user.update({
        where: { id: userId },
        data: input,
        select: ADMIN_SELECT,
      });
      await this.audit.record({
        action: 'user.update',
        entityType: 'User',
        entityId: userId,
        summary: `Alterou o ADMIN ${admin.name}`,
        before: { name: before.name, email: before.email, cpf: before.cpf },
        after: input,
      });
      return admin;
    });
  }

  async setActive(tenantId: string, userId: string, active: boolean) {
    await this.tenants.get(tenantId);
    return this.prisma.withTenant(tenantId, async () => {
      // Lock the active ADMINs so two concurrent deactivations cannot leave
      // the tenant without one.
      const activeAdmins = await this.prisma.db.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE is_admin AND active ORDER BY id FOR UPDATE`;
      const admin = await this.findAdmin(userId);
      if (!active && admin.active && activeAdmins.length <= 1) {
        throw businessRule('A empresa precisa ter pelo menos 1 ADMIN ativo.');
      }
      const updated = await this.prisma.db.user.update({
        where: { id: userId },
        data: { active, deactivatedAt: active ? null : new Date() },
        select: ADMIN_SELECT,
      });
      if (!active) await this.sessions.revokeUserSessions([userId]);
      await this.audit.record({
        action: active ? 'user.reactivate' : 'user.deactivate',
        entityType: 'User',
        entityId: userId,
        summary: `${active ? 'Reativou' : 'Desativou'} o ADMIN ${updated.name}`,
      });
      return updated;
    });
  }

  private async findAdmin(userId: string) {
    const admin = await this.prisma.db.user.findFirst({
      where: { id: userId, isAdmin: true },
    });
    if (!admin) throw notFound('ADMIN não encontrado.');
    return admin;
  }
}
