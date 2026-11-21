import { z } from 'zod';
import { optionalText } from '../core/address.js';
import { zName, zPositiveQty } from '../core/zod.js';

const zJustification = () =>
  z.string().trim().min(3, 'Escreva a justificativa.').max(500);

export const stockEntrySchema = z.object({
  productId: z.uuid(),
  quantity: zPositiveQty(),
  note: optionalText(),
});

export const stockExitSchema = z.object({
  productId: z.uuid(),
  quantity: zPositiveQty(),
  reasonId: z.uuid('Escolha o motivo.'),
  justification: zJustification(),
});

export const stockMinimumSchema = z.object({
  productId: z.uuid(),
  minimum: z
    .number()
    .int('Use números inteiros.')
    .min(0, 'O mínimo não pode ser negativo.'),
});

export const stockTransferSchema = z
  .object({
    productId: z.uuid(),
    fromBranchId: z.uuid(),
    toBranchId: z.uuid(),
    quantity: zPositiveQty(),
    justification: zJustification(),
  })
  .refine((v) => v.fromBranchId !== v.toBranchId, {
    path: ['toBranchId'],
    message: 'Escolha uma filial de destino diferente da origem.',
  });

export const exitReasonNameSchema = z.object({ name: zName().max(60) });
export { zJustification };
