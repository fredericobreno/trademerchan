import { Injectable } from '@nestjs/common';
import { pageQuery, toPage } from '../../core/crud/pagination.js';
import { PrismaService } from '../../core/database/prisma.service.js';
import { notFound } from '../../core/graphql/errors.js';
import { StorageService } from '../../core/storage/storage.service.js';
import { currentBranchId, currentUser } from '../auth/access.service.js';

type Balance = {
  productId: string;
  onHand: number;
  reserved: number;
  location: string | null;
  minimum: number;
};

@Injectable()
export class StockQueriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  private toItem(
    product: {
      id: string;
      code: number;
      name: string;
      imageKey: string | null;
      active: boolean;
      branchId: string | null;
      brand: { name: string };
    },
    balance: Balance | undefined,
  ) {
    const operator = currentUser().role === 'OPERATOR';
    const onHand = balance?.onHand ?? 0;
    const reserved = balance?.reserved ?? 0;
    const available = onHand - reserved;
    const minimum = balance?.minimum ?? 0;
    return {
      product: {
        id: product.id,
        code: product.code,
        name: product.name,
        imageUrl: this.storage.url(product.imageKey),
        brandName: product.brand.name,
        active: product.active,
        branchId: product.branchId,
      },
      onHand: operator ? null : onHand,
      reserved: operator ? null : reserved,
      available,
      location: balance?.location ?? null,
      minimum,
      belowMinimum: minimum > 0 && available < minimum,
    };
  }

  /**
   * Company products plus branch products, with their balance in the branch.
   * Inactive products only show up when they still have stock.
   */
  async list(
    search?: string | null,
    brandId?: string | null,
    belowMinimum?: boolean | null,
  ) {
    const branchId = currentBranchId();
    const term = search?.trim();
    const products = await this.prisma.db.product.findMany({
      where: {
        AND: [
          { OR: [{ branchId: null }, { branchId }] },
          brandId ? { brandId } : {},
          term
            ? {
                OR: [
                  { name: { contains: term, mode: 'insensitive' } },
                  ...(/^\d+$/.test(term) ? [{ code: Number(term) }] : []),
                ],
              }
            : {},
        ],
      },
      include: { brand: { select: { name: true } } },
      orderBy: { code: 'asc' },
    });
    const balances = await this.prisma.db.stockBalance.findMany({
      where: { branchId, productId: { in: products.map((p) => p.id) } },
    });
    const byProduct = new Map(balances.map((b) => [b.productId, b]));
    return products
      .map((p) => this.toItem(p, byProduct.get(p.id)))
      .filter(
        (item) =>
          item.product.active ||
          (byProduct.get(item.product.id)?.onHand ?? 0) > 0,
      )
      .filter((item) => !belowMinimum || item.belowMinimum);
  }

  async item(productId: string) {
    const branchId = currentBranchId();
    const product = await this.prisma.db.product.findFirst({
      where: { id: productId, OR: [{ branchId: null }, { branchId }] },
      include: { brand: { select: { name: true } } },
    });
    if (!product) throw notFound('Produto não encontrado nesta filial.');
    const balance = await this.prisma.db.stockBalance.findUnique({
      where: { branchId_productId: { branchId, productId } },
    });
    return this.toItem(product, balance ?? undefined);
  }

  async history(
    productId: string,
    first?: number | null,
    after?: string | null,
  ) {
    const branchId = currentBranchId();
    const { size, ...query } = pageQuery({ first, after });
    const rows = await this.prisma.db.stockLedger.findMany({
      where: { branchId, productId },
      ...query,
    });
    const reasonIds = [
      ...new Set(rows.flatMap((r) => (r.reasonId ? [r.reasonId] : []))),
    ];
    const reasons = await this.prisma.db.exitReason.findMany({
      where: { id: { in: reasonIds } },
      select: { id: true, name: true },
    });
    const reasonName = new Map(reasons.map((r) => [r.id, r.name]));
    const orderIds = [
      ...new Set(rows.flatMap((r) => (r.orderId ? [r.orderId] : []))),
    ];
    const orders = await this.prisma.db.order.findMany({
      where: { id: { in: orderIds } },
      select: { id: true, number: true },
    });
    const orderNumber = new Map(orders.map((o) => [o.id, o.number]));
    return toPage(
      rows.map((r) => ({
        ...r,
        reasonName: r.reasonId ? (reasonName.get(r.reasonId) ?? null) : null,
        orderNumber: r.orderId ? (orderNumber.get(r.orderId) ?? null) : null,
      })),
      size,
    );
  }
}
