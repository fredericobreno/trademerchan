import { z } from 'zod';
import { optionalText } from '../core/address.js';
import { zPositiveQty } from '../core/zod.js';
import { zJustification } from '../stock/stock.schemas.js';

const items = z
  .array(z.object({ productId: z.uuid(), quantity: zPositiveQty() }))
  .min(1, 'Inclua pelo menos 1 produto.')
  .refine(
    (list) => new Set(list.map((i) => i.productId)).size === list.length,
    'O mesmo produto aparece duas vezes: some as quantidades.',
  );

export const createOrderSchema = z.object({
  id: z.uuid(),
  clientId: z.uuid('Escolha o cliente.'),
  note: optionalText(),
  items,
  offline: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
  createdAt: z.coerce.date().nullish(),
});

export const updateOrderSchema = z.object({
  note: optionalText(),
  items,
  offline: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
});

export const approveOrderSchema = z.object({
  id: z.uuid(),
  items: z
    .array(
      z.object({
        productId: z.uuid(),
        approvedQuantity: z
          .number()
          .int()
          .min(0, 'A quantidade não pode ser negativa.'),
      }),
    )
    .refine((list) => list.some((i) => i.approvedQuantity > 0), {
      message:
        'Aprove pelo menos 1 item. Para recusar o pedido inteiro, reprove.',
    }),
});

export const orderJustificationSchema = z.object({
  id: z.uuid(),
  justification: zJustification(),
  offline: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
});

export const rejectOrderSchema = z.object({
  id: z.uuid(),
  reason: zJustification(),
});

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
