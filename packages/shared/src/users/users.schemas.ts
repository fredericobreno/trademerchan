import { z } from 'zod';
import { BRANCH_ROLES } from '../core/roles.js';
import { zCode, zCpf, zEmail, zName } from '../core/zod.js';

export const membershipSchema = z.object({
  branchId: z.uuid(),
  role: z.enum(BRANCH_ROLES, 'Papel inválido.'),
});

export const userSchema = z.object({
  code: zCode(),
  name: zName(),
  email: zEmail(),
  cpf: zCpf(),
  memberships: z
    .array(membershipSchema)
    .refine(
      (list) => new Set(list.map((m) => m.branchId)).size === list.length,
      'A mesma filial aparece duas vezes.',
    ),
});
