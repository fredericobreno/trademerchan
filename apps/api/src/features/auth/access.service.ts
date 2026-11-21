import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Role, roleAtLeast } from 'shared';
import type { AuthPolicy } from '../../core/context/policy.js';
import {
  type Actor,
  requireContext,
} from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { forbidden, unauthenticated } from '../../core/graphql/errors.js';
import { type AccessClaims, verifyAccessToken } from './jwt.js';
import { effectiveRole } from './roles.js';

export type UserActor = Extract<Actor, { kind: 'user' }>;

/**
 * Reads, on every request and inside its transaction, whether the user, the
 * branch and the tenant are active and what the current role is.
 * Authorization uses this role, never the token's.
 */
@Injectable()
export class AccessService {
  readonly secret: Uint8Array;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.secret = new TextEncoder().encode(config.getOrThrow('JWT_SECRET'));
  }

  async authenticate(bearer: string | undefined, policy: AuthPolicy) {
    const ctx = requireContext();
    if (bearer) {
      const claims = await verifyAccessToken(this.secret, bearer);
      if (!claims) {
        if (policy.type !== 'public') throw unauthenticated();
      } else {
        ctx.actor = await this.loadActor(claims);
      }
    }
    this.authorize(policy);
  }

  private async loadActor(claims: AccessClaims): Promise<Actor> {
    const ctx = requireContext();
    if (claims.kind === 'platform') {
      const sameScope = ctx.platform
        ? claims.tenantId === null
        : claims.tenantId !== null && claims.tenantId === ctx.tenantId;
      if (!sameScope) throw unauthenticated();
      const user = await this.prisma.base.platformUser.findUnique({
        where: { id: claims.sub },
        select: { id: true, name: true },
      });
      if (!user) throw unauthenticated();
      if (ctx.platform)
        return { kind: 'platform', userId: user.id, name: user.name };
      return {
        kind: 'user',
        userId: user.id,
        name: `${user.name} (plataforma)`,
        branchId: claims.branchId,
        role: 'SUPER_ADMIN',
        platformUser: true,
      };
    }

    if (ctx.platform || !ctx.tenantId || claims.tenantId !== ctx.tenantId) {
      throw unauthenticated();
    }
    const role = await this.currentRole(claims.sub, claims.branchId);
    if (!role.active) throw unauthenticated('Sua conta está desativada.');
    if (claims.branchId && !role.role) {
      throw unauthenticated('Você não tem mais acesso a esta filial.');
    }
    return {
      kind: 'user',
      userId: claims.sub,
      name: role.name,
      branchId: claims.branchId,
      role: role.role,
    };
  }

  /** Current role of the user in the branch, read from the database. */
  async currentRole(userId: string, branchId: string | null) {
    const user = await this.prisma.db.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        active: true,
        isAdmin: true,
        memberships: {
          // Only the selected branch matters; none in the company context.
          where: { branchId: branchId ?? undefined },
          take: branchId ? 1 : 0,
          select: {
            branchId: true,
            role: true,
            branch: { select: { active: true } },
          },
        },
      },
    });
    if (!user) return { active: false, name: '', role: null };
    if (branchId && user.isAdmin) {
      const exists = await this.prisma.db.branch.count({
        where: { id: branchId },
      });
      if (!exists) return { active: user.active, name: user.name, role: null };
    }
    const role = effectiveRole(
      {
        isAdmin: user.isAdmin,
        memberships: user.memberships.map((m) => ({
          branchId: m.branchId,
          role: m.role as Role,
          branchActive: m.branch.active,
        })),
      },
      branchId,
    );
    return { active: user.active, name: user.name, role };
  }

  private authorize(policy: AuthPolicy) {
    const { actor, platform, tenantId } = requireContext();
    if (policy.type === 'public') return;
    if (!actor) throw unauthenticated();
    if (policy.type === 'session') return;
    if (policy.type === 'platform') {
      if (!platform || actor.kind !== 'platform') throw forbidden();
      return;
    }
    if (platform || !tenantId || actor.kind !== 'user') throw forbidden();
    const role = actor.role;
    if (policy.type === 'company') {
      if (actor.branchId !== null || !role || !roleAtLeast(role, 'ADMIN')) {
        throw forbidden('Esta ação é feita no contexto da empresa.');
      }
      return;
    }
    if (policy.type === 'branch') {
      if (!actor.branchId) throw forbidden('Selecione uma filial.');
      if (!role || !roleAtLeast(role, policy.min)) throw forbidden();
    }
  }
}

/** The authenticated tenant actor of the request. */
export const currentUser = (): UserActor => {
  const { actor } = requireContext();
  if (actor?.kind !== 'user') throw unauthenticated();
  return actor;
};

/** Branch selected by the actor; fails in the company context. */
export const currentBranchId = () => {
  const actor = currentUser();
  if (!actor.branchId) throw forbidden('Selecione uma filial.');
  return actor.branchId;
};
