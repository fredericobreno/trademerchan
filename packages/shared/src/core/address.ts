import { z } from 'zod';
import { UFS } from './validators.js';
import { zCep } from './zod.js';

const optionalText = () =>
  z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((v) => (v ? v : null));

/** Optional address (CEP, street, number, complement, district, city, UF). */
export const addressFields = {
  zipCode: zCep()
    .nullish()
    .or(z.literal('').transform(() => null))
    .transform((v) => v ?? null),
  street: optionalText(),
  number: optionalText(),
  complement: optionalText(),
  district: optionalText(),
  city: optionalText(),
  state: z
    .enum(UFS, 'UF inválida.')
    .nullish()
    .or(z.literal('').transform(() => null))
    .transform((v) => v ?? null),
};

export { optionalText };
