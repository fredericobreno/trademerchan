import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import {
  emptyContext,
  runWithContext,
} from '../src/core/context/request-context.js';
import {
  onAfterCommit,
  PrismaService,
} from '../src/core/database/prisma.service.js';
import { createTenant, ownerQuery, resetDatabase } from './support/db.js';

/**
 * Probes the RLS mechanism with a throwaway table that follows the same
 * pattern every tenant table uses (`app_enable_tenant_rls`).
 */
describe('multi-tenancy and RLS (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tenantA: string;
  let tenantB: string;

  // Prisma promises are lazy: await them inside the context.
  const inTenant = <T>(tenantId: string | null, fn: () => Promise<T>) =>
    runWithContext({ ...emptyContext(), tenantId }, async () => fn());

  const names = () =>
    prisma.db.$queryRaw<
      { name: string }[]
    >`SELECT name FROM rls_probe ORDER BY name`;

  beforeAll(async () => {
    await resetDatabase();
    await ownerQuery('DROP TABLE IF EXISTS rls_probe');
    await ownerQuery(
      'CREATE TABLE rls_probe (id serial PRIMARY KEY, tenant_id uuid NOT NULL, name text NOT NULL)',
    );
    await ownerQuery("SELECT app_enable_tenant_rls('rls_probe')");
    await ownerQuery(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON rls_probe TO trademerchan_app; GRANT USAGE ON SEQUENCE rls_probe_id_seq TO trademerchan_app',
    );
    tenantA = await createTenant('aurora');
    tenantB = await createTenant('boasafra');
    await createTenant('horizonte', 'SUSPENDED');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    for (const [tenant, name] of [
      [tenantA, 'a1'],
      [tenantA, 'a2'],
      [tenantB, 'b1'],
    ] as const) {
      // No tenant_id in the insert: the column default fills it.
      await inTenant(tenant, () =>
        prisma.transaction(
          () =>
            prisma.db
              .$executeRaw`INSERT INTO rls_probe (name) VALUES (${name})`,
        ),
      );
    }
  });

  afterAll(async () => {
    await app.close();
    await ownerQuery('DROP TABLE IF EXISTS rls_probe');
  });

  it('fills tenant_id from the transaction setting', async () => {
    const { rows } = await ownerQuery<{ tenant_id: string; name: string }>(
      'SELECT tenant_id, name FROM rls_probe ORDER BY name',
    );
    expect(rows.map((r) => [r.name, r.tenant_id])).toEqual([
      ['a1', tenantA],
      ['a2', tenantA],
      ['b1', tenantB],
    ]);
  });

  it('isolates raw queries by tenant, inside and outside transactions', async () => {
    expect(await inTenant(tenantA, names)).toEqual([
      { name: 'a1' },
      { name: 'a2' },
    ]);
    expect(await inTenant(tenantB, () => prisma.transaction(names))).toEqual([
      { name: 'b1' },
    ]);
  });

  it('returns nothing when no tenant is set', async () => {
    expect(await inTenant(null, names)).toEqual([]);
  });

  it('rejects writing rows of another tenant', async () => {
    await expect(
      inTenant(tenantA, () =>
        prisma.transaction(
          () =>
            prisma.db
              .$executeRaw`INSERT INTO rls_probe (tenant_id, name) VALUES (${tenantB}::uuid, 'x')`,
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('does not let the app role turn RLS off', async () => {
    await expect(
      prisma.base.$executeRawUnsafe(
        'ALTER TABLE rls_probe DISABLE ROW LEVEL SECURITY',
      ),
    ).rejects.toThrow(/must be owner/);
  });

  it('switches tenant with withTenant and restores it', async () => {
    const seen = await inTenant(tenantA, () =>
      prisma.transaction(async () => {
        const inB = await prisma.withTenant(tenantB, names);
        const backInA = await names();
        return { inB, backInA };
      }),
    );
    expect(seen.inB).toEqual([{ name: 'b1' }]);
    expect(seen.backInA).toHaveLength(2);
  });

  it('runs after-commit callbacks only when the transaction commits', async () => {
    const calls: string[] = [];
    await inTenant(tenantA, () =>
      prisma.transaction(async () => {
        onAfterCommit(() => calls.push('committed'));
      }),
    );
    await expect(
      inTenant(tenantA, () =>
        prisma.transaction(async () => {
          onAfterCommit(() => calls.push('rolled back'));
          throw new Error('boom');
        }),
      ),
    ).rejects.toThrow('boom');
    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toEqual(['committed']);
  });

  describe('subdomain resolution', () => {
    const health = (host: string) =>
      request(app.getHttpServer())
        .post('/graphql')
        .set('Host', host)
        .send({ query: '{ health }' });

    it('serves a known tenant', async () => {
      const res = await health('aurora.localhost:3000');
      expect(res.body.data).toEqual({ health: 'ok' });
    });

    it('answers unknown tenants as nonexistent', async () => {
      const res = await health('nope.localhost');
      expect(res.status).toBe(404);
      expect(res.body.errors[0].extensions.code).toBe('NOT_FOUND');
    });

    it('answers deleted tenants as nonexistent', async () => {
      await ownerQuery(
        "UPDATE tenants SET deleted_at = now() WHERE subdomain = 'boasafra'",
      );
      const res = await health('boasafra.localhost');
      expect(res.status).toBe(404);
    });

    it('blocks operations on a suspended tenant', async () => {
      const res = await health('horizonte.localhost');
      expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
    });

    it('serves the platform portal on admin', async () => {
      const res = await health('admin.localhost');
      expect(res.body.data).toEqual({ health: 'ok' });
    });
  });
});
