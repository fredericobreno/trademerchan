import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';

const SNAPSHOT = `query ($since: DateTime) {
  branchSnapshot(since: $since) {
    serverTime full
    clients { id active }
    products { id code orderable }
    stock { productId available }
  }
}`;

type Snapshot = {
  serverTime: string;
  full: boolean;
  clients: { id: string; active: boolean }[];
  products: { id: string; code: number; orderable: boolean }[];
  stock: { productId: string; available: number }[];
};

describe('offline sync down (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let eva: string;
  let bruno: string;
  let carla: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    eva = (await loginAs(gql, 'eva@aurora.com.br')).token;
    bruno = (await loginAs(gql, 'bruno@aurora.com.br')).token;
    carla = (await loginAs(gql, 'carla@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const snapshot = async (since?: string) =>
    (
      await gql<{ branchSnapshot: Snapshot }>(SNAPSHOT, {
        token: eva,
        variables: { since },
      })
    ).data.branchSnapshot;

  it('downloads everything of the branch the first time', async () => {
    const full = await snapshot();
    expect(full.full).toBe(true);
    expect(full.clients).toHaveLength(4);
    expect(full.products.map((p) => p.code)).toEqual(
      expect.arrayContaining([101, 108, 201, 202]),
    );
    expect(full.products.find((p) => p.code === 108)?.orderable).toBe(false);
    expect(
      full.stock.find((s) => s.productId === SEED.products.arroz)?.available,
    ).toBe(100);
  });

  it('then only what changed, deactivations included', async () => {
    const first = await snapshot();
    await new Promise((r) => setTimeout(r, 10));
    expect(await snapshot(first.serverTime)).toMatchObject({
      full: false,
      clients: [],
      products: [],
      stock: [],
    });

    await gql(
      'mutation ($id: UUID!) { setClientActive(id: $id, active: false) { id } }',
      {
        token: bruno,
        variables: { id: SEED.clients.doisIrmaos },
      },
    );
    await gql(
      'mutation ($p: UUID!) { stockEntry(input: { productId: $p, quantity: 3 }) { onHand } }',
      { token: carla, variables: { p: SEED.products.acucar } },
    );
    await gql(
      'mutation ($id: UUID!) { setBrandActive(id: $id, active: false) { id } }',
      {
        token: bruno,
        variables: { id: SEED.brands.doceLar },
      },
    );
    const delta = await snapshot(first.serverTime);
    expect(delta.clients).toEqual([
      { id: SEED.clients.doisIrmaos, active: false },
    ]);
    expect(delta.stock).toEqual([
      { productId: SEED.products.acucar, available: 48 },
    ]);
    expect(delta.products).toEqual([
      { id: SEED.products.doceDeLeite, code: 201, orderable: false },
    ]);
  });
});
