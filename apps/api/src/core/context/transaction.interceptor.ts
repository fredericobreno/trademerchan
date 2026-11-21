import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import type { GraphQLResolveInfo } from 'graphql';
import { from, lastValueFrom, type Observable } from 'rxjs';
import { PrismaService } from '../database/prisma.service.js';
import { forbidden } from '../graphql/errors.js';
import { requireContext } from './request-context.js';

export const ALLOW_SUSPENDED_TENANT = 'allowSuspendedTenant';

/** Lets a resolver run on a suspended tenant (e.g. public branding). */
export const AllowSuspendedTenant = () =>
  SetMetadata(ALLOW_SUSPENDED_TENANT, true);

/** Hook run inside the request transaction, before the resolver. */
export type BeforeResolve = (
  context: ExecutionContext,
  info: GraphQLResolveInfo,
) => Promise<void>;

export const BEFORE_RESOLVE = Symbol('BEFORE_RESOLVE');

/**
 * Wraps every root Query/Mutation resolver in one transaction with
 * `app.tenant_id` set. Authorization hooks run inside the same transaction.
 */
@Injectable()
export class TransactionInterceptor implements NestInterceptor {
  private readonly hooks: BeforeResolve[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  register(hook: BeforeResolve) {
    this.hooks.push(hook);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType<GqlContextType>() !== 'graphql') return next.handle();
    const info =
      GqlExecutionContext.create(context).getInfo<GraphQLResolveInfo>();
    const root = info.parentType.name;
    if (root !== 'Query' && root !== 'Mutation') return next.handle();

    return from(
      this.prisma.transaction(async () => {
        const ctx = requireContext();
        const allowSuspended = this.reflector.getAllAndOverride<boolean>(
          ALLOW_SUSPENDED_TENANT,
          [context.getHandler(), context.getClass()],
        );
        if (ctx.tenant?.status === 'SUSPENDED' && !allowSuspended) {
          throw forbidden('Esta empresa está suspensa.');
        }
        for (const hook of this.hooks) await hook(context, info);
        return lastValueFrom(next.handle(), { defaultValue: undefined });
      }),
    );
  }
}
