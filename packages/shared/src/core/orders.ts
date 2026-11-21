export const ORDER_STATUSES = [
  'AWAITING_APPROVAL',
  'PICKING',
  'IN_TRANSIT',
  'DELIVERED',
  'RETURNED',
  'REJECTED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  AWAITING_APPROVAL: 'Aguardando aprovação',
  PICKING: 'Em separação',
  IN_TRANSIT: 'Em trânsito',
  DELIVERED: 'Entregue',
  RETURNED: 'Retornado',
  REJECTED: 'Reprovado',
  CANCELLED: 'Cancelado',
};

export const FINAL_ORDER_STATUSES: readonly OrderStatus[] = [
  'DELIVERED',
  'RETURNED',
  'REJECTED',
  'CANCELLED',
];

export const isFinalStatus = (status: OrderStatus) =>
  FINAL_ORDER_STATUSES.includes(status);

/** Forward transitions done by the BACK_OFFICE, besides cancellation. */
const FORWARD: Partial<Record<OrderStatus, readonly OrderStatus[]>> = {
  AWAITING_APPROVAL: ['PICKING', 'REJECTED'],
  PICKING: ['IN_TRANSIT'],
  IN_TRANSIT: ['DELIVERED', 'RETURNED'],
};

export const nextStatuses = (status: OrderStatus): readonly OrderStatus[] =>
  FORWARD[status] ?? [];

/** One-step undo allowed between non-final statuses. */
export const previousStatus = (status: OrderStatus): OrderStatus | null => {
  if (status === 'IN_TRANSIT') return 'PICKING';
  if (status === 'PICKING') return 'AWAITING_APPROVAL';
  return null;
};

export const canCancel = (status: OrderStatus) => !isFinalStatus(status);
