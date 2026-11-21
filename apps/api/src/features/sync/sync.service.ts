import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service.js';
import { currentBranchId } from '../auth/access.service.js';

/**
 * Offline data of the selected branch: clients, orderable products and
 * available stock. Deltas use `updatedAt`, so deactivations reach devices.
 */
@Injectable()
export class SyncService {
  constructor(private readonly prisma: PrismaService) {}

  async snapshot(since?: Date | null) {
    const branchId = currentBranchId();
    // Taken before reading, so nothing changed meanwhile is missed next time.
    const serverTime = new Date();
    const changed = since ? { updatedAt: { gt: since } } : {};
    const [clients, products, stock] = await Promise.all([
      this.prisma.db.client.findMany({
        where: { branchId, ...changed },
        select: {
          id: true,
          code: true,
          legalName: true,
          tradeName: true,
          district: true,
          city: true,
          active: true,
        },
      }),
      this.prisma.db.product.findMany({
        where: {
          AND: [
            { OR: [{ branchId: null }, { branchId }] },
            since
              ? {
                  OR: [
                    { updatedAt: { gt: since } },
                    { brand: { updatedAt: { gt: since } } },
                  ],
                }
              : {},
          ],
        },
        include: { brand: { select: { name: true, active: true } } },
      }),
      this.prisma.db.stockBalance.findMany({
        where: { branchId, ...changed },
        select: { productId: true, onHand: true, reserved: true },
      }),
    ]);
    return {
      serverTime,
      full: !since,
      clients,
      products: products.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        brandName: p.brand.name,
        orderable: p.active && p.brand.active,
      })),
      stock: stock.map((s) => ({
        productId: s.productId,
        available: s.onHand - s.reserved,
      })),
    };
  }
}
