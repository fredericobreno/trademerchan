import type { Prisma } from '../../generated/prisma/client.js';

export const ORDER_INCLUDE = {
  client: {
    select: {
      id: true,
      code: true,
      legalName: true,
      tradeName: true,
      active: true,
    },
  },
  operator: { select: { name: true } },
  items: {
    include: {
      product: {
        select: {
          code: true,
          name: true,
          active: true,
          brand: { select: { active: true } },
        },
      },
    },
    orderBy: { product: { code: 'asc' as const } },
  },
  history: { orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

export type StockInfo = Map<
  string,
  { location: string | null; available: number }
>;

export const toOrderGraph = (
  o: OrderRow,
  opts: { actorId: string; stock?: StockInfo },
) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  note: o.note,
  offline: o.offline,
  createdAt: o.createdAt,
  client: {
    id: o.client.id,
    code: o.client.code,
    name: o.client.tradeName || o.client.legalName,
    active: o.client.active,
  },
  operatorId: o.operatorId,
  operatorName: o.operator.name,
  items: o.items.map((i) => ({
    id: i.id,
    productId: i.productId,
    productCode: i.product.code,
    productName: i.product.name,
    productActive: i.product.active && i.product.brand.active,
    location: opts.stock?.get(i.productId)?.location ?? null,
    available: opts.stock?.get(i.productId)?.available ?? null,
    quantity: i.quantity,
    approvedQuantity: i.approvedQuantity,
    unavailable: i.unavailable,
  })),
  history: o.history,
  totalUnits: o.items.reduce(
    (sum, i) => sum + (i.approvedQuantity ?? i.quantity),
    0,
  ),
  editable: o.operatorId === opts.actorId && o.status === 'AWAITING_APPROVAL',
});
