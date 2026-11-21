import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../../generated/prisma/client.js';
import {
  currentContext,
  emptyContext,
  type RequestContext,
  runWithContext,
} from '../context/request-context.js';
import { reportError } from '../observability/error-reporter.js';

const logger = new Logger('Database');

/** Throw it inside a transaction to commit the work done so far and still fail. */
export class CommitAndThrow extends Error {
  constructor(readonly error: Error) {
    super(error.message);
  }
}

export type Db = Prisma.TransactionClient;

const setTenant = (tx: Db, tenantId: string | null) =>
  tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId ?? ''}, true)`;

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  readonly base: PrismaClient;
  private readonly scoped: Db;

  constructor(configService: ConfigService) {
    const adapter = new PrismaPg({
      connectionString: configService.getOrThrow<string>('DATABASE_URL'),
    });
    this.base = new PrismaClient({ adapter });
    const base = this.base;
    // Outside a transaction, each query runs in its own short transaction
    // that sets the tenant first, so RLS filters it.
    const scope = async ({
      model,
      operation,
      args,
      query,
    }: {
      model?: string;
      operation: string;
      args: unknown;
      query: (args: unknown) => Promise<unknown>;
    }) => {
      const tenantId = currentContext()?.tenantId;
      if (!tenantId) return query(args);
      return base.$transaction(async (tx) => {
        await setTenant(tx, tenantId);
        const target = (model
          ? tx[(model[0]?.toLowerCase() + model.slice(1)) as keyof Db]
          : tx) as unknown as Record<
          string,
          (...a: unknown[]) => Promise<unknown>
        >;
        const run = target[operation];
        if (!run) throw new Error(`Unknown operation ${operation}`);
        return Array.isArray(args)
          ? run.apply(target, args)
          : run.call(target, args);
      });
    };
    this.scoped = base.$extends({
      query: {
        $allModels: { $allOperations: scope },
        $queryRaw: scope,
        $executeRaw: scope,
        $queryRawUnsafe: scope,
        $executeRawUnsafe: scope,
      },
    } as never) as unknown as Db;
  }

  async onModuleInit() {
    await this.base.$connect();
  }

  async onModuleDestroy() {
    await this.base.$disconnect();
  }

  /** Client for the current request: its transaction, or a tenant-scoped client. */
  get db(): Db {
    return currentContext()?.tx ?? this.scoped;
  }

  /**
   * Runs `fn` in one transaction with `app.tenant_id` set. Joins the current
   * transaction when there is one. After-commit callbacks run only on commit.
   */
  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    const parent = currentContext();
    if (parent?.tx) return fn();
    const ctx: RequestContext = {
      ...(parent ?? emptyContext()),
      afterCommit: [],
    };
    let deferred: Error | undefined;
    const result = await this.base.$transaction(
      async (tx) => {
        await setTenant(tx, ctx.tenantId);
        return runWithContext({ ...ctx, tx }, async () => {
          try {
            return await fn();
          } catch (error) {
            if (error instanceof CommitAndThrow) {
              deferred = error.error;
              return undefined as T;
            }
            throw error;
          }
        });
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
    // Fire and forget: the response does not wait for push or e-mail.
    const callbacks = ctx.afterCommit ?? [];
    if (callbacks.length > 0) void runAfterCommit(callbacks);
    if (deferred) throw deferred;
    return result;
  }

  /**
   * Runs `fn` acting inside another tenant (platform work by the SUPER_ADMIN).
   * Inside a transaction, switches `app.tenant_id` and restores it afterwards.
   */
  async withTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    const parent = currentContext();
    if (parent?.tx) {
      const tx = parent.tx;
      await setTenant(tx, tenantId);
      try {
        // `fn` may return a lazy PrismaPromise: await it inside the context.
        return await runWithContext({ ...parent, tenantId }, async () => fn());
      } finally {
        await setTenant(tx, parent.tenantId);
      }
    }
    return runWithContext({ ...(parent ?? emptyContext()), tenantId }, () =>
      this.transaction(async () => fn()),
    );
  }
}

const runAfterCommit = async (callbacks: Array<() => unknown>) => {
  for (const callback of callbacks) {
    try {
      await callback();
    } catch (error) {
      reportError(error, { stage: 'after-commit' });
      logger.error(
        'After-commit callback failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
};

/** Queues work (push, e-mail) to run only after the current transaction commits. */
export const onAfterCommit = (callback: () => unknown) => {
  const ctx = currentContext();
  if (ctx?.tx && ctx.afterCommit) {
    ctx.afterCommit.push(callback);
    return;
  }
  void Promise.resolve()
    .then(callback)
    .catch((error) =>
      logger.error(
        'After-commit callback failed',
        error instanceof Error ? error.stack : String(error),
      ),
    );
};
