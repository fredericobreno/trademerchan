export const NOTIFICATION_TYPES = [
  'ORDER_CREATED',
  'ORDER_STATUS_CHANGED',
  'STOCK_BELOW_MINIMUM',
  'SYNC_ACTION_REJECTED',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
