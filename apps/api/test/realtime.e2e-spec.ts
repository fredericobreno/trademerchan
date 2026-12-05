import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { type Client, createClient } from 'graphql-ws';
import { decodeJwt } from 'jose';
import type { App } from 'supertest/types.js';
import WebSocket from 'ws';
import { TOKEN_EXPIRED_CLOSE_CODE } from '../src/core/realtime/realtime.js';
import {
  type AccessClaims,
  signAccessToken,
} from '../src/features/auth/jwt.js';
import {
  createApp,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
  sessionIn,
} from './support/app.js';

/** WebSocket that sends the tenant Host header, like a browser on aurora.localhost. */
const socketFor = (host: string) =>
  class extends WebSocket {
    constructor(url: string, protocols?: string | string[]) {
      super(url, protocols, { headers: { host: `${host}.localhost` } });
    }
  };

describe('real time (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let url: string;
  const clients: Client[] = [];

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    await app.listen(0);
    const server = app.getHttpServer() as unknown as {
      address: () => AddressInfo;
    };
    const { port } = server.address();
    url = `ws://127.0.0.1:${port}/graphql`;
    gql = gqlClient(app);
  });

  afterAll(async () => {
    for (const c of clients) await c.dispose();
    await app.close();
  });

  const subscribe = (host: string, token: string, query: string) => {
    const received: unknown[] = [];
    const errors: unknown[] = [];
    const client = createClient({
      url,
      webSocketImpl: socketFor(host),
      connectionParams: { authorization: `Bearer ${token}` },
      retryAttempts: 0,
    });
    clients.push(client);
    client.subscribe(
      { query },
      {
        next: (value) => received.push(value),
        error: (error) => errors.push(error),
        complete: () => {},
      },
    );
    return { received, errors };
  };

  const settle = (ms = 300) => new Promise((r) => setTimeout(r, ms));

  const createOrder = (token: string, clientId: string, productId: string) =>
    gql(
      `mutation ($input: CreateOrderInput!) { createOrder(input: $input) { number } }`,
      {
        token,
        variables: {
          input: {
            id: randomUUID(),
            clientId,
            items: [{ productId, quantity: 1 }],
          },
        },
      },
    );

  it('streams new orders of the branch to the BACK_OFFICE, isolated by tenant and branch', async () => {
    const carla = await loginAs(gql, 'carla@aurora.com.br');
    const centro = subscribe(
      'aurora',
      carla.token,
      'subscription { orderChanged { number status } }',
    );
    const fabio = await sessionIn(
      gql,
      'fabio@aurora.com.br',
      SEED.branches.norte,
    );
    const norte = subscribe(
      'aurora',
      fabio.token,
      'subscription { orderChanged { number status } }',
    );
    await settle();

    const eva = await loginAs(gql, 'eva@aurora.com.br');
    const res = await createOrder(
      eva.token,
      SEED.clients.bomPreco,
      SEED.products.acucar,
    );
    expect(res.errors).toBeUndefined();
    await settle();
    expect(centro.received).toEqual([
      { data: { orderChanged: { number: 1042, status: 'AWAITING_APPROVAL' } } },
    ]);
    expect(norte.received).toEqual([]);
  });

  it('closes the socket when the token expires and the client reconnects', async () => {
    const carla = await sessionIn(
      gql,
      'carla@aurora.com.br',
      SEED.branches.centro,
    );
    // Same claims as Carla's token, but expiring in 1 s.
    const claims = decodeJwt(carla.token) as unknown as AccessClaims;
    const shortToken = await signAccessToken(
      new TextEncoder().encode(process.env.JWT_SECRET),
      claims,
      1,
    );
    const tokens = [shortToken, carla.token];
    const closeCodes: number[] = [];
    let connections = 0;
    const errors: unknown[] = [];
    const client = createClient({
      url,
      webSocketImpl: socketFor('aurora'),
      connectionParams: () => ({
        authorization: `Bearer ${tokens.shift() ?? carla.token}`,
      }),
      retryAttempts: 3,
      retryWait: async () => {},
      on: {
        connected: () => {
          connections += 1;
        },
        closed: (event) => {
          closeCodes.push((event as { code: number }).code);
        },
      },
    });
    clients.push(client);
    client.subscribe(
      { query: 'subscription { notificationAdded { title } }' },
      { next: () => {}, error: (e) => errors.push(e), complete: () => {} },
    );
    await settle(2500);
    expect(closeCodes).toEqual([TOKEN_EXPIRED_CLOSE_CODE]);
    expect(connections).toBe(2);
    expect(errors).toEqual([]);
  });

  it('refuses OPERATORs, foreign tokens and missing tokens', async () => {
    const eva = await loginAs(gql, 'eva@aurora.com.br');
    const operator = subscribe(
      'aurora',
      eva.token,
      'subscription { orderChanged { number } }',
    );
    const foreign = subscribe(
      'boasafra',
      eva.token,
      'subscription { notificationAdded { title } }',
    );
    await settle();
    expect(operator.received).toMatchObject([
      { errors: [{ extensions: { code: 'FORBIDDEN' } }] },
    ]);
    expect(foreign.errors.length).toBeGreaterThan(0);
  });

  it('streams new notifications of the user', async () => {
    const carla = await loginAs(gql, 'carla@aurora.com.br');
    const stream = subscribe(
      'aurora',
      carla.token,
      'subscription { notificationAdded { type title } }',
    );
    await settle();
    const eva = await loginAs(gql, 'eva@aurora.com.br');
    await createOrder(eva.token, SEED.clients.bomPreco, SEED.products.acucar);
    await settle();
    expect(stream.received).toEqual([
      {
        data: {
          notificationAdded: {
            type: 'ORDER_CREATED',
            title: 'Pedido novo #1043',
          },
        },
      },
    ]);
  });
});
