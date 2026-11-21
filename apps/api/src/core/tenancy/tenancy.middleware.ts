import { randomUUID } from 'node:crypto';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import {
  type RequestContext,
  runWithContext,
} from '../context/request-context.js';
import { PrismaService } from '../database/prisma.service.js';

export const PLATFORM_SUBDOMAIN = 'admin';

/** `aurora.localhost:5173` → `aurora`; bare base domain → null. */
export const subdomainOf = (host: string | undefined, baseDomain: string) => {
  const hostname = (host ?? '').split(':')[0]?.toLowerCase() ?? '';
  const suffix = `.${baseDomain}`;
  if (!hostname.endsWith(suffix)) return null;
  const sub = hostname.slice(0, -suffix.length);
  return sub && !sub.includes('.') ? sub : null;
};

/**
 * Resolves the tenant from the `Host` subdomain and opens the request context.
 * Unknown or deleted tenants answer as nonexistent before any resolver.
 */
@Injectable()
export class TenancyMiddleware implements NestMiddleware {
  private readonly baseDomain: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.baseDomain = config.getOrThrow<string>('APP_BASE_DOMAIN');
  }

  async use(req: Request, res: Response, next: NextFunction) {
    const requestId = String(res.getHeader('x-request-id') ?? randomUUID());
    const sub = subdomainOf(req.headers.host, this.baseDomain);
    const ctx: RequestContext = {
      requestId,
      tenantId: null,
      tenant: null,
      platform: sub === PLATFORM_SUBDOMAIN,
      actor: null,
    };
    if (sub && sub !== PLATFORM_SUBDOMAIN) {
      const tenant = await this.prisma.base.tenant.findFirst({
        where: { subdomain: sub, deletedAt: null },
        select: { id: true, subdomain: true, status: true },
      });
      if (!tenant) {
        res.status(404).json({
          errors: [
            {
              message: 'Empresa não encontrada.',
              extensions: { code: 'NOT_FOUND' },
            },
          ],
        });
        return;
      }
      ctx.tenantId = tenant.id;
      ctx.tenant = tenant;
    }
    runWithContext(ctx, () => next());
  }
}
