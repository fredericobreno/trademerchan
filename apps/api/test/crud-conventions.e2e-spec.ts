import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { AuditService } from '../src/core/audit/audit.service.js';
import {
  emptyContext,
  runWithContext,
} from '../src/core/context/request-context.js';
import { nextCode } from '../src/core/crud/codes.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { createTenant, ownerQuery, resetDatabase } from './support/db.js';

describe('CRUD conventions and audit log (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let audit: AuditService;
  let tenantA: string;
  let tenantB: string;

  const as = <T>(tenantId: string, fn: () => Promise<T>) =>
    runWithContext(
      {
        ...emptyContext(),
        tenantId,
        actor: {
          kind: 'user',
          userId: '0195f0a0-0000-7000-8000-000000000001',
          branchId: null,
          role: 'ADMIN',
          name: 'Ana',
        },
      },
      async () => fn(),
    );

  beforeAll(async () => {
    await resetDatabase();
    await ownerQuery('DROP TABLE IF EXISTS code_probe');
    await ownerQuery(
      'CREATE TABLE code_probe (id serial PRIMARY KEY, tenant_id uuid NOT NULL, code int NOT NULL, active boolean NOT NULL DEFAULT true, UNIQUE (tenant_id, code))',
    );
    await ownerQuery("SELECT app_enable_tenant_rls('code_probe')");
    await ownerQuery(
      'GRANT SELECT, INSERT, UPDATE ON code_probe TO trademerchan_app; GRANT USAGE ON SEQUENCE code_probe_id_seq TO trademerchan_app',
    );
    tenantA = await createTenant('aurora');
    tenantB = await createTenant('boasafra');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    audit = app.get(AuditService);
  });

  afterAll(async () => {
    await app.close();
    await ownerQuery('DROP TABLE IF EXISTS code_probe');
  });

  it('suggests max(code) + 1 per tenant, counting inactive rows', async () => {
    await as(tenantA, () =>
      prisma.transaction(async () => {
        await prisma.db
          .$executeRaw`INSERT INTO code_probe (code, active) VALUES (1, true), (7, false)`;
      }),
    );
    expect(await as(tenantA, () => nextCode(prisma.db, 'code_probe'))).toBe(8);
    expect(await as(tenantB, () => nextCode(prisma.db, 'code_probe'))).toBe(1);
  });

  it('writes audit rows in the request transaction', async () => {
    await as(tenantA, () =>
      prisma.transaction(() =>
        audit.record({
          action: 'branch.create',
          entityType: 'Branch',
          summary: 'Criou a filial Centro',
          after: { name: 'Centro' },
        }),
      ),
    );
    await expect(
      as(tenantA, () =>
        prisma.transaction(async () => {
          await audit.record({
            action: 'branch.update',
            entityType: 'Branch',
            summary: 'Não deve ficar',
          });
          throw new Error('rollback');
        }),
      ),
    ).rejects.toThrow('rollback');

    const rows = await as(tenantA, () => prisma.db.auditLog.findMany());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      tenantId: tenantA,
      actorName: 'Ana',
      actorRole: 'ADMIN',
      action: 'branch.create',
      after: { name: 'Centro' },
    });
    expect(await as(tenantB, () => prisma.db.auditLog.count())).toBe(0);
  });

  it('never lets the app role change or delete audit rows', async () => {
    await expect(
      as(tenantA, () => prisma.db.auditLog.deleteMany()),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(tenantA, () =>
        prisma.db.auditLog.updateMany({ data: { summary: 'x' } }),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});
