import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  emptyContext,
  runWithContext,
} from '../src/core/context/request-context.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { StockService } from '../src/features/stock/stock.service.js';
import {
  createApp,
  errorCode,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';
import { ownerQuery } from './support/db.js';

const { products, branches, reasons, users } = SEED;

const ITEM = `query ($p: UUID!) { stockItem(productId: $p) { onHand reserved available minimum location belowMinimum } }`;
const ENTRY = `mutation ($p: UUID!, $q: Int!) { stockEntry(input: { productId: $p, quantity: $q, note: "NF 1" }) { onHand available } }`;
const EXIT = `mutation ($p: UUID!, $q: Int!, $r: UUID!) {
  stockExit(input: { productId: $p, quantity: $q, reasonId: $r, justification: "Avaria no transporte" }) { onHand available }
}`;

const alerts = async (userId: string) => {
  const { rows } = await ownerQuery<{ n: number }>(
    "SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'STOCK_BELOW_MINIMUM'",
    [userId],
  );
  return rows[0]?.n ?? 0;
};

describe('stock (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let carla: string;
  let bruno: string;
  let ana: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    carla = (await loginAs(gql, 'carla@aurora.com.br')).token;
    bruno = (await loginAs(gql, 'bruno@aurora.com.br')).token;
    ana = (await loginAs(gql, 'ana@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('a new tenant starts with the 3 default exit reasons', async () => {
    const root = (await loginAs(gql, 'root@plataforma.app', { host: 'admin' }))
      .token;
    const created = await gql<{ createTenant: { id: string } }>(
      `mutation { createTenant(input: { legalName: "Z Ltda", tradeName: "Z", cnpj: "11.444.777/0001-61", subdomain: "zeta" }) { id } }`,
      { host: 'admin', token: root },
    );
    const { rows } = await ownerQuery<{ name: string }>(
      'SELECT name FROM exit_reasons WHERE tenant_id = $1 ORDER BY name',
      [created.data.createTenant.id],
    );
    expect(rows.map((r) => r.name)).toEqual([
      'Ajuste de inventário',
      'Perda',
      'Quebra',
    ]);
  });

  it('registers entries and exits in the ledger', async () => {
    expect(
      (
        await gql(ENTRY, {
          token: carla,
          variables: { p: products.acucar, q: 5 },
        })
      ).data,
    ).toEqual({ stockEntry: { onHand: 50, available: 50 } });
    expect(
      (
        await gql(EXIT, {
          token: carla,
          variables: { p: products.acucar, q: 3, r: reasons.quebra },
        })
      ).data,
    ).toEqual({ stockExit: { onHand: 47, available: 47 } });
    const history = await gql<{
      stockHistory: {
        nodes: {
          type: string;
          onHandDelta: number;
          reasonName: string | null;
        }[];
      };
    }>(
      `query ($p: UUID!) { stockHistory(productId: $p) { nodes { type onHandDelta reasonName } } }`,
      {
        token: carla,
        variables: { p: products.acucar },
      },
    );
    expect(history.data.stockHistory.nodes).toEqual([
      { type: 'MANUAL_EXIT', onHandDelta: -3, reasonName: 'Quebra' },
      { type: 'ENTRY', onHandDelta: 5, reasonName: null },
      { type: 'IMPORT', onHandDelta: 45, reasonName: null },
    ]);
  });

  it('exits only up to the available quantity and with an active reason', async () => {
    const tooMuch = await gql(EXIT, {
      token: carla,
      variables: { p: products.acucar, q: 48, r: reasons.perda },
    });
    expect(errorCode(tooMuch)).toBe('BUSINESS_RULE');
    expect(tooMuch.errors?.[0]?.message).toBe(
      'Estoque insuficiente: Açúcar cristal — 2 kg.',
    );
    await ownerQuery('UPDATE exit_reasons SET active = false WHERE id = $1', [
      reasons.perda,
    ]);
    expect(
      errorCode(
        await gql(EXIT, {
          token: carla,
          variables: { p: products.acucar, q: 1, r: reasons.perda },
        }),
      ),
    ).toBe('VALIDATION_FAILED');
    await ownerQuery('UPDATE exit_reasons SET active = true WHERE id = $1', [
      reasons.perda,
    ]);
  });

  it('follows the role rules', async () => {
    const eva = (await loginAs(gql, 'eva@aurora.com.br')).token;
    expect(
      errorCode(
        await gql(ENTRY, {
          token: eva,
          variables: { p: products.acucar, q: 1 },
        }),
      ),
    ).toBe('FORBIDDEN');
    const item = await gql(ITEM, {
      token: eva,
      variables: { p: products.arroz },
    });
    // 120 on hand, 20 reserved by the seeded orders #1040 and #1041.
    expect(item.data).toMatchObject({
      stockItem: { onHand: null, reserved: null, available: 100 },
    });
    const min = await gql(
      `mutation ($p: UUID!) { setStockMinimum(productId: $p, minimum: 5) { minimum } }`,
      { token: carla, variables: { p: products.acucar } },
    );
    expect(errorCode(min)).toBe('FORBIDDEN');
  });

  describe('minimum alert', () => {
    it('fires once when crossing, not again below, and again after going back up', async () => {
      // Arroz in Centro: 120 on hand, minimum 40.
      const before = await alerts(users.carla);
      await gql(EXIT, {
        token: carla,
        variables: { p: products.arroz, q: 81, r: reasons.ajuste },
      });
      expect(await alerts(users.carla)).toBe(before + 1);
      expect(await alerts(users.bruno)).toBeGreaterThan(0);
      await gql(EXIT, {
        token: carla,
        variables: { p: products.arroz, q: 5, r: reasons.ajuste },
      });
      expect(await alerts(users.carla)).toBe(before + 1);
      await gql(ENTRY, {
        token: carla,
        variables: { p: products.arroz, q: 50 },
      });
      await gql(EXIT, {
        token: carla,
        variables: { p: products.arroz, q: 50, r: reasons.ajuste },
      });
      expect(await alerts(users.carla)).toBe(before + 2);
    });

    it('fires once when raising the minimum above the available quantity', async () => {
      // Açúcar: 47 available, minimum 20.
      const before = await alerts(users.carla);
      const res = await gql(
        `mutation ($p: UUID!) { setStockMinimum(productId: $p, minimum: 60) { minimum belowMinimum } }`,
        { token: bruno, variables: { p: products.acucar } },
      );
      expect(res.data).toEqual({
        setStockMinimum: { minimum: 60, belowMinimum: true },
      });
      expect(await alerts(users.carla)).toBe(before + 1);
      await gql(
        `mutation ($p: UUID!) { setStockMinimum(productId: $p, minimum: 70) { minimum } }`,
        {
          token: bruno,
          variables: { p: products.acucar },
        },
      );
      expect(await alerts(users.carla)).toBe(before + 1);
    });

    it('lists products below the minimum', async () => {
      const res = await gql<{ stock: { product: { code: number } }[] }>(
        '{ stock(belowMinimum: true) { product { code } } }',
        { token: carla },
      );
      expect(res.data.stock.map((i) => i.product.code)).toEqual(
        expect.arrayContaining([101, 103, 106, 202]),
      );
    });
  });

  it('never oversells when two reservations race for the last units', async () => {
    const prisma = app.get(PrismaService);
    const stock = app.get(StockService);
    // Café in Centro: 18 on hand, 6 reserved by order #1040: 12 available.
    const reserve = () =>
      runWithContext({ ...emptyContext(), tenantId: SEED.tenants.aurora }, () =>
        prisma.transaction(() =>
          stock.tryApply({
            branchId: branches.centro,
            productId: products.cafe,
            type: 'RESERVE',
            onHand: 0,
            reserved: 10,
          }),
        ),
      );
    const results = await Promise.all([reserve(), reserve()]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const { rows } = await ownerQuery(
      'SELECT on_hand, reserved FROM stock_balances WHERE branch_id = $1 AND product_id = $2',
      [branches.centro, products.cafe],
    );
    expect(rows[0]).toEqual({ on_hand: 18, reserved: 16 });
  });

  describe('transfers', () => {
    const TRANSFER = `mutation ($input: StockTransferInput!) { transferStock(input: $input) { quantity fromBranchName toBranchName } }`;

    it('moves company products at once, writing both ledger rows', async () => {
      const res = await gql(TRANSFER, {
        token: ana,
        variables: {
          input: {
            productId: products.macarrao,
            fromBranchId: branches.centro,
            toBranchId: branches.norte,
            quantity: 30,
            justification: 'Reforço da Norte',
          },
        },
      });
      expect(res.data).toEqual({
        transferStock: {
          quantity: 30,
          fromBranchName: 'Centro',
          toBranchName: 'Norte',
        },
      });
      const { rows } = await ownerQuery<{
        type: string;
        on_hand_delta: number;
      }>(
        `SELECT type, on_hand_delta FROM stock_ledger
         WHERE product_id = $1 AND type IN ('TRANSFER_OUT', 'TRANSFER_IN') ORDER BY type`,
        [products.macarrao],
      );
      // Enum order: TRANSFER_OUT comes before TRANSFER_IN.
      expect(rows).toEqual([
        { type: 'TRANSFER_OUT', on_hand_delta: -30 },
        { type: 'TRANSFER_IN', on_hand_delta: 30 },
      ]);
    });

    it('rejects branch products and quantities above the available, writing nothing', async () => {
      const branchProduct = await gql(TRANSFER, {
        token: ana,
        variables: {
          input: {
            productId: products.rapadura,
            fromBranchId: branches.centro,
            toBranchId: branches.norte,
            quantity: 1,
            justification: 'Teste',
          },
        },
      });
      expect(branchProduct.errors?.[0]?.message).toBe(
        'Só produtos da empresa podem ser transferidos.',
      );
      const tooMuch = await gql(TRANSFER, {
        token: ana,
        variables: {
          input: {
            productId: products.feijao,
            fromBranchId: branches.sobral,
            toBranchId: branches.norte,
            quantity: 61,
            justification: 'Teste',
          },
        },
      });
      expect(errorCode(tooMuch)).toBe('BUSINESS_RULE');
      const { rows } = await ownerQuery(
        "SELECT count(*)::int AS n FROM stock_transfers WHERE justification = 'Teste'",
      );
      expect(rows[0]).toEqual({ n: 0 });
    });
  });

  it('keeps the ledger append-only', async () => {
    const prisma = app.get(PrismaService);
    await expect(
      runWithContext(
        { ...emptyContext(), tenantId: SEED.tenants.aurora },
        async () => prisma.db.stockLedger.deleteMany(),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});
