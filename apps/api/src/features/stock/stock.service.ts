import { Injectable } from '@nestjs/common';
import { crossedBelowMinimum, type LedgerType } from 'shared';
import { requireContext } from '../../core/context/request-context.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { businessRule, notFound } from '../../core/graphql/errors.js';
import { NotificationsService } from '../notifications/notifications.service.js';

export type Movement = {
  branchId: string;
  productId: string;
  type: LedgerType;
  /** Change of on_hand. */
  onHand: number;
  /** Change of reserved. */
  reserved: number;
  orderId?: string | null;
  transferId?: string | null;
  reasonId?: string | null;
  note?: string | null;
};

export type MovementResult = {
  productId: string;
  onHand: number;
  reserved: number;
  available: number;
};

type BalanceRow = { on_hand: number; reserved: number; minimum: number };

export class InsufficientStock extends Error {
  constructor(readonly productIds: string[]) {
    super('Estoque insuficiente.');
  }
}

/**
 * The only place that changes stock. Each movement runs a conditional UPDATE
 * (never below the reserved quantity), writes the ledger in the same
 * transaction and fires the minimum alert when available crosses the minimum.
 */
@Injectable()
export class StockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Products the branch can move: company products and its own. */
  async assertProductInBranch(branchId: string, productId: string) {
    const product = await this.prisma.db.product.findUnique({
      where: { id: productId },
      select: { branchId: true, name: true },
    });
    if (
      !product ||
      (product.branchId !== null && product.branchId !== branchId)
    ) {
      throw notFound('Produto não encontrado nesta filial.');
    }
    return product;
  }

  private async ensureBalance(branchId: string, productId: string) {
    await this.prisma.db.$executeRaw`
      INSERT INTO stock_balances (id, branch_id, product_id, updated_at)
      VALUES (gen_random_uuid(), ${branchId}::uuid, ${productId}::uuid, now())
      ON CONFLICT (branch_id, product_id) DO NOTHING`;
  }

  /**
   * Applies one movement or throws InsufficientStock. Never lets on_hand go
   * below reserved, nor reserved below zero.
   */
  async apply(m: Movement): Promise<MovementResult> {
    const result = await this.tryApply(m);
    if (!result) throw new InsufficientStock([m.productId]);
    return result;
  }

  /** Same as apply, but returns null instead of throwing (offline orders). */
  async tryApply(m: Movement): Promise<MovementResult | null> {
    await this.ensureBalance(m.branchId, m.productId);
    const rows = await this.prisma.db.$queryRaw<BalanceRow[]>`
      UPDATE stock_balances
      SET on_hand = on_hand + ${m.onHand},
          reserved = reserved + ${m.reserved},
          updated_at = now()
      WHERE branch_id = ${m.branchId}::uuid
        AND product_id = ${m.productId}::uuid
        AND on_hand + ${m.onHand} >= reserved + ${m.reserved}
        AND reserved + ${m.reserved} >= 0
      RETURNING on_hand, reserved, minimum`;
    const row = rows[0];
    if (!row) return null;
    await this.ledger(m, row);
    const after = row.on_hand - row.reserved;
    const before = after - (m.onHand - m.reserved);
    if (crossedBelowMinimum(before, after, row.minimum)) {
      await this.alertMinimum(m.branchId, m.productId, after, row.minimum);
    }
    return {
      productId: m.productId,
      onHand: row.on_hand,
      reserved: row.reserved,
      available: after,
    };
  }

  /**
   * Applies several movements in one transaction, locking rows in product id
   * order to avoid deadlocks. All or nothing.
   */
  async applyMany(movements: Movement[]) {
    const sorted = [...movements].sort((a, b) =>
      a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0,
    );
    const failed: string[] = [];
    const results: MovementResult[] = [];
    for (const m of sorted) {
      const r = await this.tryApply(m);
      if (r) results.push(r);
      else failed.push(m.productId);
    }
    if (failed.length > 0) throw new InsufficientStock(failed);
    return results;
  }

  /** Sets on_hand to a value (spreadsheet import). Fails below reserved. */
  async setOnHand(
    branchId: string,
    productId: string,
    quantity: number,
    note?: string,
  ) {
    await this.ensureBalance(branchId, productId);
    const [current] = await this.prisma.db.$queryRaw<BalanceRow[]>`
      SELECT on_hand, reserved, minimum FROM stock_balances
      WHERE branch_id = ${branchId}::uuid AND product_id = ${productId}::uuid
      FOR UPDATE`;
    if (!current) throw notFound();
    const delta = quantity - current.on_hand;
    if (delta === 0) return null;
    return this.apply({
      branchId,
      productId,
      type: 'IMPORT',
      onHand: delta,
      reserved: 0,
      note,
    });
  }

  /** Changes the minimum; alerts if available goes from >= old to < new. */
  async setMinimum(branchId: string, productId: string, minimum: number) {
    await this.ensureBalance(branchId, productId);
    const [before] = await this.prisma.db.$queryRaw<BalanceRow[]>`
      SELECT on_hand, reserved, minimum FROM stock_balances
      WHERE branch_id = ${branchId}::uuid AND product_id = ${productId}::uuid
      FOR UPDATE`;
    if (!before) throw notFound();
    await this.prisma.db.stockBalance.update({
      where: { branchId_productId: { branchId, productId } },
      data: { minimum },
    });
    const available = before.on_hand - before.reserved;
    if (crossedBelowMinimum(available, available, before.minimum, minimum)) {
      await this.alertMinimum(branchId, productId, available, minimum);
    }
    return { previous: before.minimum, available };
  }

  async setLocation(
    branchId: string,
    productId: string,
    location: string | null,
  ) {
    await this.ensureBalance(branchId, productId);
    const before = await this.prisma.db.stockBalance.findUniqueOrThrow({
      where: { branchId_productId: { branchId, productId } },
    });
    await this.prisma.db.stockBalance.update({
      where: { branchId_productId: { branchId, productId } },
      data: { location },
    });
    return before.location;
  }

  private async ledger(m: Movement, row: BalanceRow) {
    const { actor } = requireContext();
    await this.prisma.db.stockLedger.create({
      data: {
        branchId: m.branchId,
        productId: m.productId,
        type: m.type,
        onHandDelta: m.onHand,
        reservedDelta: m.reserved,
        onHandAfter: row.on_hand,
        reservedAfter: row.reserved,
        orderId: m.orderId ?? null,
        transferId: m.transferId ?? null,
        reasonId: m.reasonId ?? null,
        note: m.note ?? null,
        actorId: actor?.userId ?? null,
        actorName: actor?.name ?? 'Sistema',
      },
    });
  }

  private async alertMinimum(
    branchId: string,
    productId: string,
    available: number,
    minimum: number,
  ) {
    const product = await this.prisma.db.product.findUnique({
      where: { id: productId },
      select: { name: true },
    });
    await this.notifications.notifyBranchRoles(
      branchId,
      ['BRANCH_ADMIN', 'BACK_OFFICE'],
      {
        type: 'STOCK_BELOW_MINIMUM',
        title: 'Estoque abaixo do mínimo',
        body: `${product?.name ?? 'Produto'}: ${available} disponível(is), mínimo ${minimum}.`,
        link: '/estoque/abaixo-do-minimo',
      },
    );
  }
}

/** Maps InsufficientStock to a pt-BR business error listing the products. */
export const insufficientStockError = async (
  prisma: PrismaService,
  error: InsufficientStock,
) => {
  const products = await prisma.db.product.findMany({
    where: { id: { in: error.productIds } },
    select: { id: true, name: true },
  });
  return businessRule(
    `Estoque insuficiente: ${products.map((p) => p.name).join(', ')}.`,
    { productIds: error.productIds },
  );
};
