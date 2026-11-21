import { Injectable } from '@nestjs/common';
import type { OrderStatus } from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import { pageQuery, toPage } from '../../core/crud/pagination.js';
import {
  CommitAndThrow,
  PrismaService,
} from '../../core/database/prisma.service.js';
import {
  AppError,
  businessRule,
  forbidden,
  notFound,
  validationFailed,
} from '../../core/graphql/errors.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { currentBranchId, currentUser } from '../auth/access.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  InsufficientStock,
  insufficientStockError,
  type Movement,
  StockService,
} from '../stock/stock.service.js';
import { ORDER_INCLUDE, toOrderGraph } from './order-graph.js';
import { OrderSupport } from './order-support.service.js';

type ItemInput = { productId: string; quantity: number };

type CreateInput = {
  id: string;
  clientId: string;
  note: string | null;
  items: ItemInput[];
  offline: boolean;
  createdAt?: Date | null;
};

export type OrderFilter = {
  status?: OrderStatus | null;
  clientId?: string | null;
  operatorId?: string | null;
  number?: number | null;
  from?: string | null;
  to?: string | null;
};

/** Day boundaries in America/Sao_Paulo (UTC-3, no daylight saving since 2019). */
const dayStart = (day: string) => new Date(`${day}T00:00:00.000-03:00`);
const nextDay = (day: string) =>
  new Date(dayStart(day).getTime() + 24 * 60 * 60 * 1000);

const AUTO_CANCEL =
  'Cancelado automaticamente: nenhum item tinha estoque quando o pedido foi sincronizado.';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly support: OrderSupport,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------- queries ----------

  async list(
    filter: OrderFilter = {},
    first?: number | null,
    after?: string | null,
  ) {
    const branchId = currentBranchId();
    const actor = currentUser();
    const where: Prisma.OrderWhereInput = {
      branchId,
      ...(this.support.isBackOffice()
        ? filter.operatorId
          ? { operatorId: filter.operatorId }
          : {}
        : { operatorId: actor.userId }),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.clientId ? { clientId: filter.clientId } : {}),
      ...(filter.number ? { number: filter.number } : {}),
      ...(filter.from || filter.to
        ? {
            createdAt: {
              ...(filter.from ? { gte: dayStart(filter.from) } : {}),
              ...(filter.to ? { lt: nextDay(filter.to) } : {}),
            },
          }
        : {}),
    };
    return this.page(where, first, after);
  }

  /** Client history: every order of the client in the branch, any operator. */
  async clientOrders(
    clientId: string,
    first?: number | null,
    after?: string | null,
  ) {
    const branchId = currentBranchId();
    return this.page({ branchId, clientId }, first, after);
  }

  private async page(
    where: Prisma.OrderWhereInput,
    first?: number | null,
    after?: string | null,
  ) {
    const { size, take, cursor, skip } = pageQuery({ first, after });
    const rows = await this.prisma.db.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      ...(cursor ? { cursor, skip } : {}),
    });
    const actorId = currentUser().userId;
    return toPage(
      rows.map((o) => toOrderGraph(o, { actorId })),
      size,
    );
  }

  async get(id: string) {
    return this.support.graph(await this.support.load(id));
  }

  // ---------- create ----------

  private async assertOrderable(
    clientId: string,
    items: ItemInput[],
    strict: boolean,
  ) {
    const branchId = currentBranchId();
    const client = await this.prisma.db.client.findFirst({
      where: { id: clientId, branchId },
    });
    if (!client)
      throw validationFailed([
        { path: 'clientId', message: 'Cliente não encontrado.' },
      ]);
    if (strict && !client.active) {
      throw validationFailed([
        { path: 'clientId', message: 'Este cliente está desativado.' },
      ]);
    }
    const products = await this.prisma.db.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
      include: { brand: { select: { active: true } } },
    });
    for (const item of items) {
      const p = products.find((x) => x.id === item.productId);
      if (!p || (p.branchId !== null && p.branchId !== branchId)) {
        throw validationFailed([
          { path: 'items', message: 'Produto não encontrado nesta filial.' },
        ]);
      }
      if (strict && (!p.active || !p.brand.active)) {
        throw validationFailed([
          { path: 'items', message: `${p.name} está desativado.` },
        ]);
      }
    }
  }

  private async nextNumber(branchId: string) {
    const [row] = await this.prisma.db.$queryRaw<
      { last_order_number: number }[]
    >`
      UPDATE branches SET last_order_number = last_order_number + 1
      WHERE id = ${branchId}::uuid
      RETURNING last_order_number`;
    if (!row) throw notFound('Filial não encontrada.');
    return row.last_order_number;
  }

  private reserve(
    branchId: string,
    orderId: string,
    productId: string,
    quantity: number,
  ): Movement {
    return {
      branchId,
      productId,
      orderId,
      type: 'RESERVE',
      onHand: 0,
      reserved: quantity,
    };
  }

  async create(input: CreateInput) {
    const branchId = currentBranchId();
    const actor = currentUser();
    // Idempotent: the outbox may send the same order twice.
    const existing = await this.prisma.db.order.findUnique({
      where: { id: input.id },
    });
    if (existing) {
      if (
        existing.operatorId !== actor.userId ||
        existing.branchId !== branchId
      ) {
        throw forbidden();
      }
      return this.support.reload(existing.id);
    }
    await this.assertOrderable(input.clientId, input.items, !input.offline);

    const unavailable = new Set<string>();
    if (input.offline) {
      // Offline: items without stock now stay on the order, unreserved.
      for (const item of [...input.items].sort((a, b) =>
        a.productId < b.productId ? -1 : 1,
      )) {
        const ok = await this.stock.tryApply(
          this.reserve(branchId, input.id, item.productId, item.quantity),
        );
        if (!ok) unavailable.add(item.productId);
      }
    }
    const number = await this.nextNumber(branchId);
    const autoCancel = input.offline && unavailable.size === input.items.length;
    await this.prisma.db.order.create({
      data: {
        id: input.id,
        branchId,
        number,
        clientId: input.clientId,
        operatorId: actor.userId,
        note: input.note,
        offline: input.offline,
        status: autoCancel ? 'CANCELLED' : 'AWAITING_APPROVAL',
        createdAt:
          input.offline && input.createdAt ? input.createdAt : new Date(),
        items: {
          create: input.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            unavailable: unavailable.has(i.productId),
          })),
        },
      },
    });
    if (!input.offline) {
      try {
        await this.stock.applyMany(
          input.items.map((i) =>
            this.reserve(branchId, input.id, i.productId, i.quantity),
          ),
        );
      } catch (error) {
        if (error instanceof InsufficientStock) {
          throw await insufficientStockError(this.prisma, error);
        }
        throw error;
      }
    }
    await this.support.history(input.id, null, 'AWAITING_APPROVAL');
    const order = { id: input.id, number, branchId, operatorId: actor.userId };
    if (autoCancel) {
      await this.support.history(
        input.id,
        'AWAITING_APPROVAL',
        'CANCELLED',
        AUTO_CANCEL,
      );
      await this.support.notifyOperator(order, 'CANCELLED', AUTO_CANCEL);
    } else {
      await this.notifications.notifyBranchRoles(branchId, ['BACK_OFFICE'], {
        type: 'ORDER_CREATED',
        title: `Pedido novo #${number}`,
        body: `${actor.name} criou um pedido aguardando aprovação.`,
        link: `/pedidos/${input.id}`,
      });
    }
    await this.audit.record({
      action: 'order.create',
      entityType: 'Order',
      entityId: input.id,
      summary: `Criou o pedido #${number}${input.offline ? ' (offline)' : ''}${autoCancel ? ', cancelado sem estoque' : ''}`,
      after: {
        clientId: input.clientId,
        items: input.items,
        unavailable: [...unavailable],
      },
    });
    return this.support.reload(input.id);
  }

  // ---------- update ----------

  /** Rejects an offline action on an order approved meanwhile, notifying. */
  private async rejectSync(
    order: Parameters<OrderSupport['notifySyncRejected']>[0],
    action: string,
  ): Promise<never> {
    await this.support.notifySyncRejected(order, action);
    throw new CommitAndThrow(
      new AppError(
        'BUSINESS_RULE',
        `O pedido já foi aprovado: a ${action} foi recusada.`,
        {
          syncRejected: true,
        },
      ),
    );
  }

  async update(
    id: string,
    input: { note: string | null; items: ItemInput[]; offline: boolean },
  ) {
    const actor = currentUser();
    await this.support.lock(id);
    const order = await this.support.load(id);
    if (order.operatorId !== actor.userId)
      throw forbidden('Só quem criou o pedido o edita.');
    if (order.status !== 'AWAITING_APPROVAL') {
      if (input.offline) await this.rejectSync(order, 'edição');
      throw businessRule('O pedido só pode ser editado antes da aprovação.');
    }
    await this.assertOrderable(order.clientId, input.items, !input.offline);

    const branchId = order.branchId;
    const oldReserved = new Map(
      order.items
        .filter((i) => !i.unavailable)
        .map((i) => [i.productId, i.quantity]),
    );
    const next = new Map(input.items.map((i) => [i.productId, i.quantity]));
    const movements: Movement[] = [];
    for (const [productId, qty] of oldReserved) {
      if (!next.has(productId)) {
        movements.push({
          branchId,
          productId,
          orderId: id,
          type: 'RELEASE',
          onHand: 0,
          reserved: -qty,
        });
      }
    }
    const unavailable = new Set<string>();
    for (const [productId, qty] of next) {
      const delta = qty - (oldReserved.get(productId) ?? 0);
      if (delta === 0) continue;
      const m: Movement = {
        branchId,
        productId,
        orderId: id,
        type: delta > 0 ? 'RESERVE' : 'RELEASE',
        onHand: 0,
        reserved: delta,
      };
      if (!input.offline) {
        movements.push(m);
        continue;
      }
      if (delta < 0) movements.push(m);
      else if (!(await this.stock.tryApply(m))) {
        // Offline edit without stock: the item stays, unreserved.
        const held = oldReserved.get(productId) ?? 0;
        if (held > 0) {
          movements.push({
            branchId,
            productId,
            orderId: id,
            type: 'RELEASE',
            onHand: 0,
            reserved: -held,
          });
        }
        unavailable.add(productId);
      }
    }
    try {
      await this.stock.applyMany(movements);
    } catch (error) {
      if (error instanceof InsufficientStock)
        throw await insufficientStockError(this.prisma, error);
      throw error;
    }
    await this.prisma.db.orderItem.deleteMany({ where: { orderId: id } });
    await this.prisma.db.order.update({
      where: { id },
      data: {
        note: input.note,
        items: {
          create: input.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            unavailable: unavailable.has(i.productId),
          })),
        },
      },
    });
    await this.audit.record({
      action: 'order.update',
      entityType: 'Order',
      entityId: id,
      summary: `Editou o pedido #${order.number}`,
      before: order.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
      })),
      after: input.items,
    });
    this.support.publishChange(id);
    return this.support.reload(id);
  }
}
