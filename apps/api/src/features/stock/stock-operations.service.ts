import { Injectable } from '@nestjs/common';
import { DEFAULT_EXIT_REASONS } from 'shared';
import { AuditService } from '../../core/audit/audit.service.js';
import { requireContext } from '../../core/context/request-context.js';
import { isUniqueViolation } from '../../core/crud/codes.js';
import { activeFilter, pageQuery, toPage } from '../../core/crud/pagination.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import {
  businessRule,
  conflict,
  notFound,
  validationFailed,
} from '../../core/graphql/errors.js';
import { currentBranchId, currentUser } from '../auth/access.service.js';
import {
  InsufficientStock,
  insufficientStockError,
  StockService,
} from './stock.service.js';
import { StockQueriesService } from './stock-queries.service.js';

@Injectable()
export class StockOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly queries: StockQueriesService,
    private readonly audit: AuditService,
  ) {}

  private async run<T>(fn: () => Promise<T>) {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof InsufficientStock) {
        throw await insufficientStockError(this.prisma, error);
      }
      throw error;
    }
  }

  // ---------- exit reasons ----------

  /** Default list of a new company. */
  async createDefaultReasons() {
    await this.prisma.db.exitReason.createMany({
      data: DEFAULT_EXIT_REASONS.map((name) => ({ name })),
      skipDuplicates: true,
    });
  }

  reasons(status?: 'ACTIVE' | 'INACTIVE' | 'ALL' | null) {
    return this.prisma.db.exitReason.findMany({
      where: { active: activeFilter(status ?? 'ALL') },
      orderBy: { name: 'asc' },
    });
  }

  private async saveReason<T>(fn: () => Promise<T>) {
    try {
      return await fn();
    } catch (error) {
      if (isUniqueViolation(error, 'name')) {
        throw conflict('Já existe um motivo com este nome.', { field: 'name' });
      }
      throw error;
    }
  }

  async createReason(name: string) {
    const reason = await this.saveReason(() =>
      this.prisma.db.exitReason.create({ data: { name } }),
    );
    await this.audit.record({
      action: 'exitReason.create',
      entityType: 'ExitReason',
      entityId: reason.id,
      summary: `Criou o motivo de saída "${name}"`,
    });
    return reason;
  }

  async renameReason(id: string, name: string) {
    const before = await this.prisma.db.exitReason.findUnique({
      where: { id },
    });
    if (!before) throw notFound('Motivo não encontrado.');
    const reason = await this.saveReason(() =>
      this.prisma.db.exitReason.update({ where: { id }, data: { name } }),
    );
    await this.audit.record({
      action: 'exitReason.update',
      entityType: 'ExitReason',
      entityId: id,
      summary: `Renomeou o motivo "${before.name}" para "${name}"`,
    });
    return reason;
  }

  async setReasonActive(id: string, active: boolean) {
    const before = await this.prisma.db.exitReason.findUnique({
      where: { id },
    });
    if (!before) throw notFound('Motivo não encontrado.');
    const reason = await this.prisma.db.exitReason.update({
      where: { id },
      data: { active, deactivatedAt: active ? null : new Date() },
    });
    await this.audit.record({
      action: active ? 'exitReason.reactivate' : 'exitReason.deactivate',
      entityType: 'ExitReason',
      entityId: id,
      summary: `${active ? 'Reativou' : 'Desativou'} o motivo "${before.name}"`,
    });
    return reason;
  }

  // ---------- movements ----------

  async entry(productId: string, quantity: number, note: string | null) {
    const branchId = currentBranchId();
    await this.stock.assertProductInBranch(branchId, productId);
    await this.stock.apply({
      branchId,
      productId,
      type: 'ENTRY',
      onHand: quantity,
      reserved: 0,
      note,
    });
    return this.queries.item(productId);
  }

  async exit(
    productId: string,
    quantity: number,
    reasonId: string,
    justification: string,
  ) {
    const branchId = currentBranchId();
    await this.stock.assertProductInBranch(branchId, productId);
    const reason = await this.prisma.db.exitReason.findUnique({
      where: { id: reasonId },
    });
    if (!reason?.active) {
      throw validationFailed([
        { path: 'reasonId', message: 'Escolha um motivo ativo.' },
      ]);
    }
    await this.run(() =>
      this.stock.apply({
        branchId,
        productId,
        type: 'MANUAL_EXIT',
        onHand: -quantity,
        reserved: 0,
        reasonId,
        note: justification,
      }),
    );
    return this.queries.item(productId);
  }

  async setLocation(productId: string, location: string | null) {
    const branchId = currentBranchId();
    const product = await this.stock.assertProductInBranch(branchId, productId);
    const before = await this.stock.setLocation(branchId, productId, location);
    await this.audit.record({
      action: 'stock.location',
      entityType: 'Product',
      entityId: productId,
      summary: `Definiu o endereço de ${product.name}: ${location ?? '—'}`,
      before: { location: before },
      after: { location },
    });
    return this.queries.item(productId);
  }

  async setMinimum(productId: string, minimum: number) {
    const branchId = currentBranchId();
    const product = await this.stock.assertProductInBranch(branchId, productId);
    const { previous } = await this.stock.setMinimum(
      branchId,
      productId,
      minimum,
    );
    await this.audit.record({
      action: 'stock.minimum',
      entityType: 'Product',
      entityId: productId,
      summary: `Definiu o estoque mínimo de ${product.name}: ${minimum}`,
      before: { minimum: previous },
      after: { minimum },
    });
    return this.queries.item(productId);
  }

  // ---------- transfers ----------

  async transfer(input: {
    productId: string;
    fromBranchId: string;
    toBranchId: string;
    quantity: number;
    justification: string;
  }) {
    const product = await this.prisma.db.product.findUnique({
      where: { id: input.productId },
      select: { name: true, code: true, branchId: true },
    });
    if (!product) throw notFound('Produto não encontrado.');
    if (product.branchId !== null) {
      throw businessRule('Só produtos da empresa podem ser transferidos.');
    }
    const branches = await this.prisma.db.branch.findMany({
      where: { id: { in: [input.fromBranchId, input.toBranchId] } },
    });
    const from = branches.find((b) => b.id === input.fromBranchId);
    const to = branches.find((b) => b.id === input.toBranchId);
    if (!from?.active || !to?.active) {
      throw businessRule('As duas filiais precisam estar ativas.');
    }
    const { actor } = requireContext();
    const transfer = await this.prisma.db.stockTransfer.create({
      data: {
        ...input,
        actorId: actor?.userId ?? null,
        actorName: actor?.name ?? 'Sistema',
      },
    });
    await this.run(async () => {
      await this.stock.apply({
        branchId: from.id,
        productId: input.productId,
        type: 'TRANSFER_OUT',
        onHand: -input.quantity,
        reserved: 0,
        transferId: transfer.id,
        note: input.justification,
      });
      await this.stock.apply({
        branchId: to.id,
        productId: input.productId,
        type: 'TRANSFER_IN',
        onHand: input.quantity,
        reserved: 0,
        transferId: transfer.id,
        note: input.justification,
      });
    });
    await this.audit.record({
      action: 'stock.transfer',
      entityType: 'StockTransfer',
      entityId: transfer.id,
      branchId: null,
      summary: `Transferiu ${input.quantity} de ${product.name} de ${from.name} para ${to.name}`,
    });
    return {
      ...transfer,
      productName: product.name,
      productCode: product.code,
      fromBranchName: from.name,
      toBranchName: to.name,
    };
  }

  async transfers(first?: number | null, after?: string | null) {
    currentUser();
    const { size, ...query } = pageQuery({ first, after });
    const rows = await this.prisma.db.stockTransfer.findMany(query);
    const [products, branches] = await Promise.all([
      this.prisma.db.product.findMany({
        where: { id: { in: rows.map((r) => r.productId) } },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.db.branch.findMany({ select: { id: true, name: true } }),
    ]);
    const product = new Map(products.map((p) => [p.id, p]));
    const branch = new Map(branches.map((b) => [b.id, b.name]));
    return toPage(
      rows.map((r) => ({
        ...r,
        productName: product.get(r.productId)?.name ?? '',
        productCode: product.get(r.productId)?.code ?? 0,
        fromBranchName: branch.get(r.fromBranchId) ?? '',
        toBranchName: branch.get(r.toBranchId) ?? '',
      })),
      size,
    );
  }
}
