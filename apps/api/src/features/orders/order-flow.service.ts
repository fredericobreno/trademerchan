import { Injectable } from '@nestjs/common';
import {
  canCancel,
  nextStatuses,
  ORDER_STATUS_LABEL,
  type OrderStatus,
  previousStatus,
} from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import {
  CommitAndThrow,
  PrismaService,
} from '../../core/database/prisma.service.js';
import {
  AppError,
  businessRule,
  forbidden,
} from '../../core/graphql/errors.js';
import { currentUser } from '../auth/access.service.js';
import {
  InsufficientStock,
  insufficientStockError,
  type Movement,
  StockService,
} from '../stock/stock.service.js';
import type { OrderRow } from './order-graph.js';
import { OrderSupport } from './order-support.service.js';

const APPROVED: readonly OrderStatus[] = ['PICKING', 'IN_TRANSIT'];

@Injectable()
export class OrderFlowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly support: OrderSupport,
    private readonly audit: AuditService,
  ) {}

  private async move(movements: Movement[]) {
    try {
      await this.stock.applyMany(movements);
    } catch (error) {
      if (error instanceof InsufficientStock)
        throw await insufficientStockError(this.prisma, error);
      throw error;
    }
  }

  /** Releases what an awaiting order holds. */
  private releaseAll(order: OrderRow): Movement[] {
    return order.items
      .filter((i) => !i.unavailable)
      .map((i) => ({
        branchId: order.branchId,
        productId: i.productId,
        orderId: order.id,
        type: 'RELEASE',
        onHand: 0,
        reserved: -i.quantity,
      }));
  }

  /** Puts the approved quantities back on hand. */
  private returnApproved(order: OrderRow): Movement[] {
    return order.items
      .filter((i) => (i.approvedQuantity ?? 0) > 0)
      .map((i) => ({
        branchId: order.branchId,
        productId: i.productId,
        orderId: order.id,
        type: 'ORDER_RETURN',
        onHand: i.approvedQuantity ?? 0,
        reserved: 0,
      }));
  }

  private async setStatus(
    order: OrderRow,
    to: OrderStatus,
    justification: string | null,
    action: string,
  ) {
    await this.prisma.db.order.update({
      where: { id: order.id },
      data: { status: to },
    });
    await this.support.history(order.id, order.status, to, justification);
    await this.support.notifyOperator(order, to, justification);
    await this.audit.record({
      action,
      entityType: 'Order',
      entityId: order.id,
      summary: `Pedido #${order.number}: ${ORDER_STATUS_LABEL[order.status]} → ${ORDER_STATUS_LABEL[to]}`,
      after: justification ? { justification } : undefined,
    });
    return this.support.reload(order.id);
  }

  private async loadLocked(id: string) {
    await this.support.lock(id);
    return this.support.load(id);
  }

  // ---------- cancel ----------

  /**
   * OPERATOR: own order, before approval. BACK_OFFICE: any non-final status.
   * Products go back to stock at once.
   */
  async cancel(id: string, justification: string, offline: boolean) {
    const order = await this.loadLocked(id);
    const actor = currentUser();
    if (!this.support.isBackOffice()) {
      if (order.operatorId !== actor.userId) throw forbidden();
      if (order.status !== 'AWAITING_APPROVAL') {
        if (offline) {
          await this.support.notifySyncRejected(order, 'cancelamento');
          throw new CommitAndThrow(
            new AppError(
              'BUSINESS_RULE',
              'O pedido já foi aprovado: o cancelamento foi recusado.',
              {
                syncRejected: true,
              },
            ),
          );
        }
        throw businessRule(
          'Você só cancela pedidos que ainda aguardam aprovação.',
        );
      }
    }
    if (!canCancel(order.status as OrderStatus)) {
      throw businessRule('Pedido finalizado não pode ser cancelado.');
    }
    await this.move(
      order.status === 'AWAITING_APPROVAL'
        ? this.releaseAll(order)
        : this.returnApproved(order),
    );
    return this.setStatus(order, 'CANCELLED', justification, 'order.cancel');
  }

  // ---------- approval ----------

  async approve(
    id: string,
    items: { productId: string; approvedQuantity: number }[],
  ) {
    const order = await this.loadLocked(id);
    if (order.status !== 'AWAITING_APPROVAL') {
      throw businessRule(
        'Só pedidos aguardando aprovação podem ser aprovados.',
      );
    }
    if (!order.client.active) {
      throw businessRule(
        'O cliente está desativado: reative-o ou reprove o pedido.',
      );
    }
    const approved = new Map(
      items.map((i) => [i.productId, i.approvedQuantity]),
    );
    const movements: Movement[] = [];
    let any = false;
    for (const item of order.items) {
      const a = approved.get(item.productId) ?? 0;
      if (a > item.quantity) {
        throw businessRule(
          `${item.product.name}: aprove no máximo ${item.quantity}.`,
        );
      }
      if (a > 0) {
        any = true;
        if (!item.product.active || !item.product.brand.active) {
          throw businessRule(
            `${item.product.name} está desativado: aprove 0 para este item.`,
          );
        }
      }
      const base = {
        branchId: order.branchId,
        productId: item.productId,
        orderId: order.id,
      };
      if (item.unavailable) {
        // Reserve and deduct on the spot, if stock arrived meanwhile.
        if (a > 0)
          movements.push({
            ...base,
            type: 'ORDER_OUT',
            onHand: -a,
            reserved: 0,
          });
      } else {
        if (a > 0)
          movements.push({
            ...base,
            type: 'ORDER_OUT',
            onHand: -a,
            reserved: -a,
          });
        if (item.quantity - a > 0) {
          movements.push({
            ...base,
            type: 'RELEASE',
            onHand: 0,
            reserved: -(item.quantity - a),
          });
        }
      }
    }
    if (!any) {
      throw businessRule(
        'Aprove pelo menos 1 item. Para recusar o pedido inteiro, reprove.',
      );
    }
    await this.move(movements);
    for (const item of order.items) {
      await this.prisma.db.orderItem.update({
        where: { id: item.id },
        data: { approvedQuantity: approved.get(item.productId) ?? 0 },
      });
    }
    return this.setStatus(order, 'PICKING', null, 'order.approve');
  }

  async reject(id: string, reason: string) {
    const order = await this.loadLocked(id);
    if (order.status !== 'AWAITING_APPROVAL') {
      throw businessRule(
        'Só pedidos aguardando aprovação podem ser reprovados.',
      );
    }
    await this.move(this.releaseAll(order));
    return this.setStatus(order, 'REJECTED', reason, 'order.reject');
  }

  // ---------- transit and delivery ----------

  async advance(id: string) {
    const order = await this.loadLocked(id);
    const to: OrderStatus | undefined =
      order.status === 'PICKING'
        ? 'IN_TRANSIT'
        : order.status === 'IN_TRANSIT'
          ? 'DELIVERED'
          : undefined;
    if (!to || !nextStatuses(order.status as OrderStatus).includes(to)) {
      throw businessRule('Este pedido não pode avançar.');
    }
    return this.setStatus(order, to, null, 'order.advance');
  }

  /** The client refused the whole order: approved products return to stock. */
  async returnOrder(id: string, justification: string) {
    const order = await this.loadLocked(id);
    if (order.status !== 'IN_TRANSIT') {
      throw businessRule('Só pedidos em trânsito podem ser retornados.');
    }
    await this.move(this.returnApproved(order));
    return this.setStatus(order, 'RETURNED', justification, 'order.return');
  }

  /**
   * One step back. Undoing the approval puts the approved quantities back on
   * hand and reserved again; unapproved items leave the order.
   */
  async undo(id: string) {
    const order = await this.loadLocked(id);
    const to = previousStatus(order.status as OrderStatus);
    if (!to || !APPROVED.includes(order.status as OrderStatus)) {
      throw businessRule('Este status não pode ser desfeito.');
    }
    if (order.status === 'PICKING') {
      const kept = order.items.filter((i) => (i.approvedQuantity ?? 0) > 0);
      const movements: Movement[] = [];
      for (const i of kept) {
        const qty = i.approvedQuantity ?? 0;
        const base = {
          branchId: order.branchId,
          productId: i.productId,
          orderId: order.id,
        };
        movements.push({
          ...base,
          type: 'ORDER_RETURN',
          onHand: qty,
          reserved: 0,
        });
        movements.push({ ...base, type: 'RESERVE', onHand: 0, reserved: qty });
      }
      await this.move(movements);
      await this.prisma.db.orderItem.deleteMany({
        where: { orderId: order.id, id: { notIn: kept.map((i) => i.id) } },
      });
      for (const i of kept) {
        await this.prisma.db.orderItem.update({
          where: { id: i.id },
          data: {
            quantity: i.approvedQuantity ?? i.quantity,
            approvedQuantity: null,
            unavailable: false,
          },
        });
      }
    }
    return this.setStatus(order, to, null, 'order.undo');
  }
}
