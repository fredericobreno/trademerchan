import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  emptyContext,
  runWithContext,
} from '../src/core/context/request-context.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import {
  type PushTarget,
  type SendResult,
  WebPushSender,
} from '../src/core/push/web-push.sender.js';
import { NotificationsService } from '../src/features/notifications/notifications.service.js';
import {
  createApp,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';
import { ownerQuery } from './support/db.js';

const SUBSCRIBE = `mutation ($input: PushSubscriptionInput!) { subscribePush(input: $input) }`;

describe('web push (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  const sent: { target: PushTarget; payload: Record<string, string> }[] = [];
  let answer: SendResult = 'sent';

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    const sender = app.get(WebPushSender);
    Object.defineProperty(sender, 'enabled', { get: () => true });
    sender.send = async (target, payload) => {
      sent.push({ target, payload: JSON.parse(payload) });
      return answer;
    };
  });

  afterAll(async () => {
    await app.close();
  });

  const notifyDiego = (rollback = false) =>
    runWithContext({ ...emptyContext(), tenantId: SEED.tenants.aurora }, () =>
      app.get(PrismaService).transaction(async () => {
        await app.get(NotificationsService).notifyUsers([SEED.users.diego], {
          type: 'ORDER_STATUS_CHANGED',
          title: 'Pedido #1 entregue',
          body: 'Cliente X',
          link: '/pedidos/1',
          branchId: SEED.branches.norte,
        });
        if (rollback) throw new Error('rollback');
      }),
    );

  const settle = () => new Promise((r) => setTimeout(r, 50));

  it('exposes the VAPID public key', async () => {
    const res = await gql('{ vapidPublicKey }');
    expect(res.errors).toBeUndefined();
  });

  it('sends to every device of the user, after commit only', async () => {
    const { token } = await loginAs(gql, 'diego@aurora.com.br');
    for (const endpoint of [
      'https://push.example/a',
      'https://push.example/b',
    ]) {
      await gql(SUBSCRIBE, {
        token,
        variables: { input: { endpoint, p256dh: 'p', auth: 'a' } },
      });
    }
    await expect(notifyDiego(true)).rejects.toThrow('rollback');
    await settle();
    expect(sent).toHaveLength(0);

    await notifyDiego();
    await settle();
    expect(sent.map((s) => s.target.endpoint).sort()).toEqual([
      'https://push.example/a',
      'https://push.example/b',
    ]);
    expect(sent[0]?.payload).toMatchObject({
      title: 'Pedido #1 entregue',
      url: `/pedidos/1?branch=${SEED.branches.norte}`,
    });
  });

  it('removes subscriptions the push service answers 410 for', async () => {
    answer = 'gone';
    await notifyDiego();
    await settle();
    const { rows } = await ownerQuery(
      'SELECT count(*)::int AS n FROM push_subscriptions',
    );
    expect(rows[0]).toEqual({ n: 0 });
    answer = 'sent';
  });

  it('unsubscribes a device', async () => {
    const { token } = await loginAs(gql, 'diego@aurora.com.br');
    await gql(SUBSCRIBE, {
      token,
      variables: {
        input: { endpoint: 'https://push.example/c', p256dh: 'p', auth: 'a' },
      },
    });
    const res = await gql(
      'mutation { unsubscribePush(endpoint: "https://push.example/c") }',
      {
        token,
      },
    );
    expect(res.data).toEqual({ unsubscribePush: true });
  });
});
