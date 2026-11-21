import { AsyncLocalStorage } from 'node:async_hooks';
import type { Role } from 'shared';
import type { Prisma } from '../../generated/prisma/client.js';

export type TenantInfo = {
  id: string;
  subdomain: string;
  status: 'ACTIVE' | 'SUSPENDED';
};

/** Who is calling. Filled by the auth layer. */
export type Actor =
  | {
      kind: 'user';
      userId: string;
      branchId: string | null;
      /** Current role, read from the database on every request. */
      role: Role | null;
      name: string;
      /** SUPER_ADMIN acting inside a tenant. */
      platformUser?: boolean;
    }
  | { kind: 'platform'; userId: string; name: string };

export type RequestContext = {
  requestId: string;
  /** Tenant resolved from the subdomain (or set explicitly for platform work). */
  tenantId: string | null;
  tenant: TenantInfo | null;
  /** True on the `admin.` portal. */
  platform: boolean;
  actor: Actor | null;
  /** Interactive transaction of the current resolver, when inside one. */
  tx?: Prisma.TransactionClient;
  afterCommit?: Array<() => unknown>;
};

const storage = new AsyncLocalStorage<RequestContext>();

export const runWithContext = <T>(ctx: RequestContext, fn: () => T): T =>
  storage.run(ctx, fn);

export const currentContext = (): RequestContext | undefined =>
  storage.getStore();

export const requireContext = (): RequestContext => {
  const ctx = storage.getStore();
  if (!ctx) throw new Error('No request context');
  return ctx;
};

export const emptyContext = (requestId = 'internal'): RequestContext => ({
  requestId,
  tenantId: null,
  tenant: null,
  platform: false,
  actor: null,
});
