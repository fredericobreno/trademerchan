import { z } from 'zod';
import { addressFields } from '../core/address.js';
import { zCnpj, zCode, zName } from '../core/zod.js';

export const branchGroupSchema = z.object({ code: zCode(), name: zName() });

export const branchSchema = z.object({
  code: zCode(),
  name: zName(),
  cnpj: zCnpj()
    .nullish()
    .or(z.literal('').transform(() => null))
    .transform((v) => v ?? null),
  ...addressFields,
  groupId: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
});
