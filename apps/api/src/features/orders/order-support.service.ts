import { Injectable } from '@nestjs/common';
import {
  ORDER_STATUS_LABEL,
  type OrderStatus,
  type Role,
  roleAtLeast,
} from 'shared';
import { requireContext } from '../../core/context/request-context.js';
import {
  onAfterCommit,
  PrismaService,
} from '../../core/database/prisma.service.js';
import { notFound } from '../../core/graphql/errors.js';
import { pubsub, topics } from '../../core/realtime/realtime.js';
import { currentBranchId, currentUser } from '../auth/access.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  ORDER_INCLUDE,
  type OrderRow,
  type StockInfo,
  toOrderGraph,
} from './order-graph.js';

/** Shared pieces of the order services: loading, history, notifications. */
@Injectable()
export class OrderSupport {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  isBackOffice() {
    const role = currentUser().role as Role | null;
    return role ? roleAtLeast(role, 'BACK_OFFICE') : false;
  }

  /** Loads an order of the branch the actor can see (OPERATOR: own only). */
  async load(id: string): Promise<OrderRow> {
    const branchId = currentBranchId();
    const order = await this.prisma.db.order.findFirst({
      where: {
        id,
        branchId,
        ...(this.isBackOffice() ? {} : { operatorId: currentUser().userId }),
      },
      include: ORDER_INCLUDE,
    });
    if (!order) throw notFound('Pedido não encontrado.');
    return order;
  }

  /** Locks the order row for the rest of the transaction. */
  async lock(id: string) {
    await this.prisma.db
      .$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
  }

  async stockOf(branchId: string, productIds: string[]): Promise<StockInfo> {
    const rows = await this.prisma.db.stockBalance.findMany({
      where: { branchId, productId: { in: productIds } },
    });
    return new Map(
      rows.map((r) => [
        r.productId,
        { location: r.location, available: r.onHand - r.reserved },
      ]),
    );
  }

  async graph(order: OrderRow) {
    const stock = this.isBackOffice()
      ? await this.stockOf(
          order.branchId,
          order.items.map((i) => i.productId),
        )
      : undefined;
    return toOrderGraph(order, { actorId: currentUser().userId, stock });
  }

  async reload(id: string) {
    const order = await this.prisma.db.order.findUniqueOrThrow({
      where: { id },
      include: ORDER_INCLUDE,
    });
    return this.graph(order);
  }

  /** Tells the BACK_OFFICE screens, after commit, that an order changed. */
  publishChange(orderId: string) {
    const { tenantId } = requireContext();
    onAfterCommit(async () => {
      if (!tenantId) return;
      const order = await this.prisma.withTenant(tenantId, () =>
        this.prisma.db.order.findUnique({
          where: { id: orderId },
          select: { id: true, number: true, status: true, branchId: true },
        }),
      );
      if (!order) return;
      await pubsub.publish(topics.orders(tenantId, order.branchId), {
        orderChanged: {
          orderId: order.id,
          number: order.number,
          status: order.status,
        },
      });
    });
  }

  async history(
    orderId: string,
    fromStatus: OrderStatus | null,
    toStatus: OrderStatus,
    justification?: string | null,
  ) {
    const { actor } = requireContext();
    await this.prisma.db.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus,
        toStatus,
        justification: justification ?? null,
        actorId: actor?.userId ?? null,
        actorName: actor?.name ?? 'Sistema',
      },
    });
    this.publishChange(orderId);
  }

  /** The OPERATOR who created the order hears about every status change. */
  async notifyOperator(
    order: { id: string; number: number; branchId: string; operatorId: string },
    status: OrderStatus,
    detail?: string | null,
  ) {
    await this.notifications.notifyUsers([order.operatorId], {
      type: 'ORDER_STATUS_CHANGED',
      title: `Pedido #${order.number}: ${ORDER_STATUS_LABEL[status]}`,
      body:
        detail ??
        `O pedido #${order.number} mudou para ${ORDER_STATUS_LABEL[status]}.`,
      link: `/pedidos/${order.id}`,
      branchId: order.branchId,
    });
  }

  async notifySyncRejected(
    order: { id: string; number: number; branchId: string; operatorId: string },
    action: string,
  ) {
    await this.notifications.notifyUsers([order.operatorId], {
      type: 'SYNC_ACTION_REJECTED',
      title: `Pedido #${order.number}: ${action} recusada`,
      body: `A ${action} feita offline foi recusada: o pedido já tinha sido aprovado.`,
      link: `/pedidos/${order.id}`,
      branchId: order.branchId,
    });
  }
}
