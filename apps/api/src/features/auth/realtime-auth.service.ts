import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { decodeJwt } from 'jose';
import {
  emptyContext,
  runWithContext,
} from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import type { WsAuth } from '../../core/realtime/realtime.js';
import { subdomainOf } from '../../core/tenancy/tenancy.middleware.js';
import { AccessService } from './access.service.js';
import { verifyAccessToken } from './jwt.js';

/**
 * Authenticates a WebSocket on connect with the same rules as HTTP: tenant of
 * the subdomain, valid token of that tenant, active user and current role.
 */
@Injectable()
export class RealtimeAuthService {
  private readonly baseDomain: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    config: ConfigService,
  ) {
    this.baseDomain = config.getOrThrow<string>('APP_BASE_DOMAIN');
  }

  authenticate = async (
    host: string | undefined,
    authorization: string | undefined,
  ): Promise<{ auth: WsAuth; expiresAt: number } | null> => {
    const sub = subdomainOf(host, this.baseDomain);
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice(7)
      : undefined;
    if (!sub || !token) return null;
    const tenant = await this.prisma.base.tenant.findFirst({
      where: { subdomain: sub, deletedAt: null, status: 'ACTIVE' },
      select: { id: true },
    });
    const claims = await verifyAccessToken(this.access.secret, token);
    if (!tenant || !claims || claims.tenantId !== tenant.id) return null;
    const expiresAt = (decodeJwt(token).exp ?? 0) * 1000;
    if (claims.kind === 'platform') {
      return {
        auth: {
          tenantId: tenant.id,
          userId: claims.sub,
          branchId: claims.branchId,
          role: 'SUPER_ADMIN',
        },
        expiresAt,
      };
    }
    const current = await runWithContext(
      { ...emptyContext(), tenantId: tenant.id },
      () =>
        this.prisma.transaction(() =>
          this.access.currentRole(claims.sub, claims.branchId),
        ),
    );
    if (!current.active || (claims.branchId && !current.role)) return null;
    return {
      auth: {
        tenantId: tenant.id,
        userId: claims.sub,
        branchId: claims.branchId,
        role: current.role,
      },
      expiresAt,
    };
  };
}
