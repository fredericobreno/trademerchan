import { z } from 'zod';
import { addressFields, optionalText } from '../core/address.js';
import { zCnpj, zCode, zName } from '../core/zod.js';

export const clientSchema = z.object({
  code: zCode(),
  cnpj: zCnpj(),
  legalName: zName(),
  tradeName: optionalText(),
  ...addressFields,
  contactName: optionalText(),
  phone: optionalText(),
  email: z
    .email('E-mail inválido.')
    .nullish()
    .or(z.literal('').transform(() => null))
    .transform((v) => (v ? v.toLowerCase() : null)),
});
