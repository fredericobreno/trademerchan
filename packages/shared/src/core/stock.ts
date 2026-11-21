export const LEDGER_TYPES = [
  'ENTRY',
  'MANUAL_EXIT',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'RESERVE',
  'RELEASE',
  'ORDER_OUT',
  'ORDER_RETURN',
  'IMPORT',
] as const;

export type LedgerType = (typeof LEDGER_TYPES)[number];

export const LEDGER_TYPE_LABEL: Record<LedgerType, string> = {
  ENTRY: 'Entrada',
  MANUAL_EXIT: 'Saída manual',
  TRANSFER_OUT: 'Transferência (saída)',
  TRANSFER_IN: 'Transferência (entrada)',
  RESERVE: 'Reserva',
  RELEASE: 'Liberação de reserva',
  ORDER_OUT: 'Baixa por pedido',
  ORDER_RETURN: 'Devolução de pedido',
  IMPORT: 'Importação',
};

export const DEFAULT_EXIT_REASONS = [
  'Perda',
  'Quebra',
  'Ajuste de inventário',
] as const;

export const available = (balance: { onHand: number; reserved: number }) =>
  balance.onHand - balance.reserved;

/** True when the available quantity crosses below the minimum. */
export const crossedBelowMinimum = (
  before: number,
  after: number,
  minimumBefore: number,
  minimumAfter = minimumBefore,
) => minimumAfter > 0 && before >= minimumBefore && after < minimumAfter;
