import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  emptyContext,
  runWithContext,
} from '../src/core/context/request-context.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import {
  type DeliveredNotification,
  NotificationsService,
} from '../src/features/notifications/notifications.service.js';
import {
  createApp,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';

const LIST = `{ notifications(first: 10) { nodes { title branchName read } pageInfo { hasNextPage } } unreadNotificationsCount }`;

describe('notification center (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let service: NotificationsService;
  let prisma: PrismaService;
  const delivered: DeliveredNotification[] = [];

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    service = app.get(NotificationsService);
    prisma = app.get(PrismaService);
    service.addChannel(async (list) => {
      delivered.push(...list);
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const inAurora = <T>(fn: () => Promise<T>) =>
    runWithContext({ ...emptyContext(), tenantId: SEED.tenants.aurora }, () =>
      prisma.transaction(fn),
    );

  it('notifies the roles of a branch and delivers after commit', async () => {
    await inAurora(() =>
      service.notifyBranchRoles(
        SEED.branches.centro,
        ['BACK_OFFICE', 'BRANCH_ADMIN'],
        {
          type: 'STOCK_BELOW_MINIMUM',
          title: 'Estoque abaixo do mínimo',
          body: 'Arroz: 3 disponíveis (mínimo 10).',
          link: '/estoque/abaixo-do-minimo',
        },
      ),
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(delivered.map((d) => d.userId).sort()).toEqual(
      [SEED.users.bruno, SEED.users.carla].sort(),
    );
  });

  it('shows a user the notifications of all their branches, only theirs', async () => {
    await inAurora(async () => {
      await service.notifyUsers([SEED.users.diego], {
        type: 'ORDER_STATUS_CHANGED',
        title: 'Pedido #1 em separação',
        body: 'Cliente X',
        link: '/pedidos/1',
        branchId: SEED.branches.centro,
      });
      await service.notifyUsers([SEED.users.diego], {
        type: 'ORDER_STATUS_CHANGED',
        title: 'Pedido #2 entregue',
        body: 'Cliente Y',
        link: '/pedidos/2',
        branchId: SEED.branches.norte,
      });
    });
    const diego = await loginAs(gql, 'diego@aurora.com.br');
    const res = await gql<{
      notifications: { nodes: unknown[] };
      unreadNotificationsCount: number;
    }>(LIST, { token: diego.token });
    // Newest first; the seed already has 2 notifications for Diego.
    expect(res.data.notifications.nodes.slice(0, 2)).toEqual([
      { title: 'Pedido #2 entregue', branchName: 'Norte', read: false },
      { title: 'Pedido #1 em separação', branchName: 'Centro', read: false },
    ]);
    expect(res.data.unreadNotificationsCount).toBe(4);
    const eva = await loginAs(gql, 'eva@aurora.com.br');
    expect((await gql(LIST, { token: eva.token })).data).toMatchObject({
      unreadNotificationsCount: 0,
    });
  });

  it('marks as read', async () => {
    const diego = await loginAs(gql, 'diego@aurora.com.br');
    expect(
      (
        await gql('mutation { markAllNotificationsRead }', {
          token: diego.token,
        })
      ).data,
    ).toEqual({ markAllNotificationsRead: 4 });
    expect((await gql(LIST, { token: diego.token })).data).toMatchObject({
      unreadNotificationsCount: 0,
    });
  });
});
