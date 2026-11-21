import { Injectable } from '@nestjs/common';
import { requireContext } from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { unauthenticated } from '../../core/graphql/errors.js';

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async me() {
    const { actor, tenantId } = requireContext();
    if (!actor) throw unauthenticated();
    if (
      actor.kind === 'platform' ||
      (actor.kind === 'user' && actor.platformUser)
    ) {
      const user = await this.prisma.base.platformUser.findUniqueOrThrow({
        where: { id: actor.userId },
      });
      const inTenant = actor.kind === 'user';
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        platform: !inTenant,
        isAdmin: inTenant,
        tenant: inTenant ? await this.tenant(tenantId) : null,
        branchId: inTenant ? actor.branchId : null,
        role: 'SUPER_ADMIN',
        branches: inTenant ? await this.allBranches() : [],
      };
    }
    const user = await this.prisma.db.user.findUniqueOrThrow({
      where: { id: actor.userId },
      include: {
        memberships: {
          include: {
            branch: {
              select: { id: true, name: true, active: true, code: true },
            },
          },
        },
      },
    });
    const branches = user.isAdmin
      ? await this.allBranches()
      : user.memberships
          .filter((m) => m.branch.active)
          .map((m) => m.branch)
          .sort((a, b) => a.code - b.code)
          .map(({ id, name, active }) => ({ id, name, active }));
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      platform: false,
      isAdmin: user.isAdmin,
      tenant: await this.tenant(tenantId),
      branchId: actor.branchId,
      role: actor.role,
      branches,
    };
  }

  private allBranches() {
    return this.prisma.db.branch.findMany({
      orderBy: { code: 'asc' },
      select: { id: true, name: true, active: true },
    });
  }

  private async tenant(tenantId: string | null) {
    if (!tenantId) return null;
    const t = await this.prisma.base.tenant.findUniqueOrThrow({
      where: { id: tenantId },
    });
    return {
      id: t.id,
      subdomain: t.subdomain,
      appName: t.appName ?? t.tradeName,
    };
  }
}
