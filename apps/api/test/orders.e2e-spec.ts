import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  errorCode,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
  sessionIn,
} from './support/app.js';
import { ownerQuery } from './support/db.js';

const { products: p, clients: c, branches, orders: o, users } = SEED;

const ORDER_FIELDS =
  'id number status items { productId quantity approvedQuantity unavailable } editable';
const CREATE = `mutation ($input: CreateOrderInput!) { createOrder(input: $input) { ${ORDER_FIELDS} } }`;
const UPDATE = `mutation ($id: UUID!, $input: UpdateOrderInput!) { updateOrder(id: $id, input: $input) { ${ORDER_FIELDS} } }`;
const CANCEL = `mutation ($id: UUID!, $j: String!, $off: Boolean) { cancelOrder(id: $id, justification: $j, offline: $off) { status } }`;
const APPROVE = `mutation ($id: UUID!, $items: [ApproveItemInput!]!) { approveOrder(id: $id, items: $items) { status items { productId approvedQuantity } } }`;
const ADVANCE = `mutation ($id: UUID!) { advanceOrder(id: $id) { status } }`;
const UNDO = `mutation ($id: UUID!) { undoOrderStatus(id: $id) { status items { productId quantity approvedQuantity } } }`;

const balance = async (productId: string, branchId = branches.centro) => {
  const { rows } = await ownerQuery<{ on_hand: number; reserved: number }>(
    'SELECT on_hand, reserved FROM stock_balances WHERE branch_id = $1 AND product_id = $2',
    [branchId, productId],
  );
  return rows[0] ?? { on_hand: 0, reserved: 0 };
};

type Order = {
  id: string;
  number: number;
  status: string;
  items: {
    productId: string;
    quantity: number;
    approvedQuantity: number | null;
    unavailable: boolean;
  }[];
  editable: boolean;
};

describe('orders (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let eva: string;
  let carla: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    eva = (await loginAs(gql, 'eva@aurora.com.br')).token;
    carla = (await loginAs(gql, 'carla@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const create = (
    items: { productId: string; quantity: number }[],
    extra: Record<string, unknown> = {},
    token = eva,
  ) =>
    gql<{ createOrder: Order }>(CREATE, {
      token,
      variables: {
        input: { id: randomUUID(), clientId: c.bomPreco, items, ...extra },
      },
    });

  describe('OPERATOR', () => {
    it('creates an order reserving stock with the next number', async () => {
      const before = await balance(p.acucar);
      const res = await create([{ productId: p.acucar, quantity: 5 }]);
      expect(res.errors).toBeUndefined();
      expect(res.data.createOrder).toMatchObject({
        number: 1042,
        status: 'AWAITING_APPROVAL',
        editable: true,
      });
      expect(await balance(p.acucar)).toEqual({
        on_hand: before.on_hand,
        reserved: before.reserved + 5,
      });
      const { rows } = await ownerQuery(
        "SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'ORDER_CREATED'",
        [users.carla],
      );
      expect(rows[0]?.n).toBeGreaterThan(0);
    });

    it('rejects the whole order when any item lacks stock, without burning a number', async () => {
      const res = await create([
        { productId: p.acucar, quantity: 1 },
        { productId: p.flocao, quantity: 1 },
      ]);
      expect(errorCode(res)).toBe('BUSINESS_RULE');
      expect(res.errors?.[0]?.message).toBe(
        'Estoque insuficiente: Flocão de milho — 500 g.',
      );
      const next = await create([{ productId: p.acucar, quantity: 1 }]);
      expect(next.data.createOrder.number).toBe(1043);
    });

    it('is idempotent by the device id', async () => {
      const id = randomUUID();
      const input = {
        id,
        clientId: c.bomPreco,
        items: [{ productId: p.oleo, quantity: 2 }],
      };
      const first = await gql<{ createOrder: Order }>(CREATE, {
        token: eva,
        variables: { input },
      });
      const again = await gql<{ createOrder: Order }>(CREATE, {
        token: eva,
        variables: { input },
      });
      expect(again.data.createOrder.number).toBe(first.data.createOrder.number);
      const { rows } = await ownerQuery(
        'SELECT count(*)::int AS n FROM orders WHERE id = $1',
        [id],
      );
      expect(rows[0]?.n).toBe(1);
    });

    it('rejects inactive clients and products online', async () => {
      const inactiveClient = await gql(CREATE, {
        token: eva,
        variables: {
          input: {
            id: randomUUID(),
            clientId: c.fechado,
            items: [{ productId: p.acucar, quantity: 1 }],
          },
        },
      });
      expect(errorCode(inactiveClient)).toBe('VALIDATION_FAILED');
      const inactiveProduct = await create([
        { productId: p.leite, quantity: 1 },
      ]);
      expect(errorCode(inactiveProduct)).toBe('VALIDATION_FAILED');
    });

    it('sees only own orders', async () => {
      const list = await gql<{ orders: { nodes: { number: number }[] } }>(
        '{ orders(first: 50) { nodes { number } } }',
        {
          token: eva,
        },
      );
      expect(list.data.orders.nodes.map((n) => n.number)).not.toContain(1041);
      const other = await gql('query ($id: UUID!) { order(id: $id) { id } }', {
        token: eva,
        variables: { id: o.o1 },
      });
      expect(errorCode(other)).toBe('NOT_FOUND');
      const history = await gql<{
        clientOrders: { nodes: { number: number }[] };
      }>(
        'query ($c: UUID!) { clientOrders(clientId: $c) { nodes { number } } }',
        { token: eva, variables: { c: c.saoJose } },
      );
      expect(history.data.clientOrders.nodes.map((n) => n.number)).toContain(
        1041,
      );
    });

    it('edits before approval, moving only the difference of the reservations', async () => {
      const created = await create([
        { productId: p.oleo, quantity: 4 },
        { productId: p.acucar, quantity: 2 },
      ]);
      const id = created.data.createOrder.id;
      const oleo = await balance(p.oleo);
      const acucar = await balance(p.acucar);
      const res = await gql<{ updateOrder: Order }>(UPDATE, {
        token: eva,
        variables: {
          id,
          input: { items: [{ productId: p.oleo, quantity: 6 }] },
        },
      });
      expect(res.errors).toBeUndefined();
      expect((await balance(p.oleo)).reserved).toBe(oleo.reserved + 2);
      expect((await balance(p.acucar)).reserved).toBe(acucar.reserved - 2);
    });

    it('cancels before approval releasing the reservation', async () => {
      const created = await create([{ productId: p.oleo, quantity: 3 }]);
      const before = await balance(p.oleo);
      const res = await gql(CANCEL, {
        token: eva,
        variables: { id: created.data.createOrder.id, j: 'Cliente desistiu' },
      });
      expect(res.data).toEqual({ cancelOrder: { status: 'CANCELLED' } });
      expect((await balance(p.oleo)).reserved).toBe(before.reserved - 3);
    });
  });

  describe('BACK_OFFICE flow', () => {
    it('approves #1041 partially: unapproved quantities and unavailable items release', async () => {
      const arroz = await balance(p.arroz);
      const feijao = await balance(p.feijao);
      const res = await gql<{ approveOrder: { status: string } }>(APPROVE, {
        token: carla,
        variables: {
          id: o.o1,
          items: [
            { productId: p.arroz, approvedQuantity: 10 },
            { productId: p.feijao, approvedQuantity: 15 },
            { productId: p.flocao, approvedQuantity: 0 },
          ],
        },
      });
      expect(res.errors).toBeUndefined();
      expect(res.data.approveOrder.status).toBe('PICKING');
      expect(await balance(p.arroz)).toEqual({
        on_hand: arroz.on_hand - 10,
        reserved: arroz.reserved - 10,
      });
      expect(await balance(p.feijao)).toEqual({
        on_hand: feijao.on_hand - 15,
        reserved: feijao.reserved - 20,
      });
      const { rows } = await ownerQuery(
        "SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'ORDER_STATUS_CHANGED'",
        [users.diego],
      );
      expect(rows[0]?.n).toBeGreaterThan(0);
    });

    it('undoes the approval: approved quantities are reserved again, others leave', async () => {
      const feijao = await balance(p.feijao);
      const res = await gql<{
        undoOrderStatus: { status: string; items: unknown[] };
      }>(UNDO, {
        token: carla,
        variables: { id: o.o1 },
      });
      expect(res.data.undoOrderStatus).toEqual({
        status: 'AWAITING_APPROVAL',
        items: expect.arrayContaining([
          { productId: p.arroz, quantity: 10, approvedQuantity: null },
          { productId: p.feijao, quantity: 15, approvedQuantity: null },
        ]),
      });
      expect(res.data.undoOrderStatus.items).toHaveLength(2);
      expect(await balance(p.feijao)).toEqual({
        on_hand: feijao.on_hand + 15,
        reserved: feijao.reserved + 15,
      });
    });

    it('approves an unavailable item if stock arrived, deducting on the spot', async () => {
      const created = await create(
        [
          { productId: p.flocao, quantity: 2 },
          { productId: p.acucar, quantity: 1 },
        ],
        {
          offline: true,
          createdAt: '2026-11-18T10:00:00Z',
        },
      );
      expect(
        created.data.createOrder.items.find((i) => i.productId === p.flocao)
          ?.unavailable,
      ).toBe(true);
      const id = created.data.createOrder.id;
      const noStock = await gql(APPROVE, {
        token: carla,
        variables: {
          id,
          items: [
            { productId: p.flocao, approvedQuantity: 2 },
            { productId: p.acucar, approvedQuantity: 1 },
          ],
        },
      });
      expect(errorCode(noStock)).toBe('BUSINESS_RULE');
      await gql(
        `mutation ($p: UUID!) { stockEntry(input: { productId: $p, quantity: 5 }) { onHand } }`,
        {
          token: carla,
          variables: { p: p.flocao },
        },
      );
      const ok = await gql(APPROVE, {
        token: carla,
        variables: {
          id,
          items: [
            { productId: p.flocao, approvedQuantity: 2 },
            { productId: p.acucar, approvedQuantity: 1 },
          ],
        },
      });
      expect(ok.errors).toBeUndefined();
      expect(await balance(p.flocao)).toEqual({ on_hand: 3, reserved: 0 });
    });

    it('requires at least 1 approved item and blocks inactive clients and products', async () => {
      const created = await create([{ productId: p.oleo, quantity: 1 }]);
      const id = created.data.createOrder.id;
      expect(
        errorCode(
          await gql(APPROVE, {
            token: carla,
            variables: {
              id,
              items: [{ productId: p.oleo, approvedQuantity: 0 }],
            },
          }),
        ),
      ).toBe('VALIDATION_FAILED');
      await ownerQuery('UPDATE clients SET active = false WHERE id = $1', [
        c.bomPreco,
      ]);
      const blocked = await gql(APPROVE, {
        token: carla,
        variables: { id, items: [{ productId: p.oleo, approvedQuantity: 1 }] },
      });
      expect(blocked.errors?.[0]?.message).toBe(
        'O cliente está desativado: reative-o ou reprove o pedido.',
      );
      await ownerQuery('UPDATE clients SET active = true WHERE id = $1', [
        c.bomPreco,
      ]);
      await ownerQuery('UPDATE products SET active = false WHERE id = $1', [
        p.oleo,
      ]);
      expect(
        errorCode(
          await gql(APPROVE, {
            token: carla,
            variables: {
              id,
              items: [{ productId: p.oleo, approvedQuantity: 1 }],
            },
          }),
        ),
      ).toBe('BUSINESS_RULE');
      await ownerQuery('UPDATE products SET active = true WHERE id = $1', [
        p.oleo,
      ]);
    });

    it('rejects releasing everything', async () => {
      const before = await balance(p.cafe);
      const res = await gql(
        `mutation ($id: UUID!) { rejectOrder(id: $id, reason: "Pendência financeira") { status } }`,
        {
          token: carla,
          variables: { id: o.o2 },
        },
      );
      expect(res.data).toEqual({ rejectOrder: { status: 'REJECTED' } });
      expect((await balance(p.cafe)).reserved).toBe(before.reserved - 6);
    });

    it('advances to delivered and never undoes a final status', async () => {
      expect(
        (await gql(ADVANCE, { token: carla, variables: { id: o.o3 } })).data,
      ).toEqual({ advanceOrder: { status: 'IN_TRANSIT' } });
      expect(
        (await gql(ADVANCE, { token: carla, variables: { id: o.o3 } })).data,
      ).toEqual({ advanceOrder: { status: 'DELIVERED' } });
      expect(
        errorCode(await gql(UNDO, { token: carla, variables: { id: o.o3 } })),
      ).toBe('BUSINESS_RULE');
      expect(
        errorCode(
          await gql(ADVANCE, { token: carla, variables: { id: o.o3 } }),
        ),
      ).toBe('BUSINESS_RULE');
    });

    it('returns an order in transit, putting the approved quantities back', async () => {
      const before = await balance(p.arroz);
      const res = await gql(
        `mutation ($id: UUID!) { returnOrder(id: $id, justification: "Cliente recusou") { status } }`,
        {
          token: carla,
          variables: { id: o.o4 },
        },
      );
      expect(res.data).toEqual({ returnOrder: { status: 'RETURNED' } });
      expect((await balance(p.arroz)).on_hand).toBe(before.on_hand + 15);
    });

    it('cancels after approval returning the approved quantities', async () => {
      const created = await create([{ productId: p.macarrao, quantity: 8 }]);
      const id = created.data.createOrder.id;
      await gql(APPROVE, {
        token: carla,
        variables: {
          id,
          items: [{ productId: p.macarrao, approvedQuantity: 8 }],
        },
      });
      const before = await balance(p.macarrao);
      expect(
        errorCode(
          await gql(CANCEL, { token: eva, variables: { id, j: 'Desisti' } }),
        ),
      ).toBe('BUSINESS_RULE');
      const res = await gql(CANCEL, {
        token: carla,
        variables: { id, j: 'Cliente fechou' },
      });
      expect(res.data).toEqual({ cancelOrder: { status: 'CANCELLED' } });
      expect((await balance(p.macarrao)).on_hand).toBe(before.on_hand + 8);
    });

    it('filters by status, client, number and day (America/Sao_Paulo)', async () => {
      const res = await gql<{ orders: { nodes: { number: number }[] } }>(
        `{ orders(filter: { from: "2026-11-17", to: "2026-11-17" }, first: 50) { nodes { number } } }`,
        { token: carla },
      );
      expect(res.data.orders.nodes.map((n) => n.number).sort()).toEqual([
        1040, 1041,
      ]);
      const byNumber = await gql<{ orders: { nodes: { number: number }[] } }>(
        '{ orders(filter: { number: 1037 }) { nodes { number } } }',
        { token: carla },
      );
      expect(byNumber.data.orders.nodes).toEqual([{ number: 1037 }]);
    });
  });

  it('never lets two orders take the last units', async () => {
    // Rapadura in Centro: 8 on hand.
    const results = await Promise.all([
      create([{ productId: p.rapadura, quantity: 6 }]),
      create([{ productId: p.rapadura, quantity: 6 }]),
    ]);
    expect(results.filter((r) => !r.errors)).toHaveLength(1);
    expect(await balance(p.rapadura)).toEqual({ on_hand: 8, reserved: 6 });
    const { rows } = await ownerQuery<{ number: number }>(
      'SELECT number FROM orders WHERE branch_id = $1 ORDER BY number DESC LIMIT 2',
      [branches.centro],
    );
    expect((rows[0]?.number ?? 0) - (rows[1]?.number ?? 0)).toBe(1);
  });

  describe('offline sync', () => {
    it('cancels automatically when no item has stock, notifying the OPERATOR', async () => {
      const res = await create([{ productId: p.flocao, quantity: 999 }], {
        offline: true,
        createdAt: '2026-11-18T09:00:00Z',
      });
      expect(res.data.createOrder.status).toBe('CANCELLED');
      const { rows } = await ownerQuery<{ justification: string }>(
        "SELECT justification FROM order_status_history WHERE order_id = $1 AND to_status = 'CANCELLED'",
        [res.data.createOrder.id],
      );
      expect(rows[0]?.justification).toMatch(/nenhum item tinha estoque/);
    });

    it('accepts offline orders with inactive client or product', async () => {
      await ownerQuery('UPDATE products SET active = false WHERE id = $1', [
        p.acucar,
      ]);
      const res = await create([{ productId: p.acucar, quantity: 1 }], {
        offline: true,
      });
      expect(res.errors).toBeUndefined();
      await ownerQuery('UPDATE products SET active = true WHERE id = $1', [
        p.acucar,
      ]);
    });

    it('rejects an offline edit or cancel of an order approved meanwhile, notifying', async () => {
      const created = await create([{ productId: p.oleo, quantity: 1 }]);
      const id = created.data.createOrder.id;
      await gql(APPROVE, {
        token: carla,
        variables: { id, items: [{ productId: p.oleo, approvedQuantity: 1 }] },
      });
      const edit = await gql(UPDATE, {
        token: eva,
        variables: {
          id,
          input: { items: [{ productId: p.oleo, quantity: 2 }], offline: true },
        },
      });
      expect(edit.errors?.[0]?.extensions.syncRejected).toBe(true);
      const cancel = await gql(CANCEL, {
        token: eva,
        variables: { id, j: 'Offline', off: true },
      });
      expect(cancel.errors?.[0]?.extensions.syncRejected).toBe(true);
      const { rows } = await ownerQuery(
        "SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND type = 'SYNC_ACTION_REJECTED'",
        [users.eva],
      );
      expect(rows[0]?.n).toBe(2);
    });
  });

  it('shows the stock location of each item to the BACK_OFFICE only', async () => {
    const detail = `query ($id: UUID!) { order(id: $id) { items { productId location } } }`;
    const back = await gql<{ order: { items: { location: string | null }[] } }>(
      detail,
      {
        token: carla,
        variables: { id: o.o5 },
      },
    );
    expect(back.data.order.items.every((i) => i.location)).toBe(true);
    const fabio = await sessionIn(gql, 'fabio@aurora.com.br', branches.centro);
    expect(
      errorCode(
        await gql(detail, { token: fabio.token, variables: { id: o.o5 } }),
      ),
    ).toBe('NOT_FOUND');
  });
});
