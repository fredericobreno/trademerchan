import { z } from 'zod';
import { optionalText } from '../core/address.js';
import { zCode, zName } from '../core/zod.js';

export const brandSchema = z.object({
  code: zCode(),
  name: zName(),
  imageKey: z
    .string()
    .nullish()
    .transform((v) => v || null),
});

export const productSchema = z.object({
  code: zCode(),
  name: zName(),
  brandId: z.uuid('Escolha a marca.'),
  description: optionalText(),
  dimensions: optionalText(),
  imageKey: z
    .string()
    .nullish()
    .transform((v) => v || null),
});
