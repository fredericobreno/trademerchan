import { z } from 'zod';
import { zCnpj, zCpf, zEmail, zName, zSubdomain } from '../core/zod.js';

export const createTenantSchema = z.object({
  legalName: zName(),
  tradeName: zName(),
  cnpj: zCnpj(),
  subdomain: zSubdomain(),
});

export const updateTenantSchema = z.object({
  id: z.uuid(),
  legalName: zName(),
  tradeName: zName(),
  cnpj: zCnpj(),
});

export const tenantAdminSchema = z.object({
  tenantId: z.uuid(),
  name: zName(),
  email: zEmail(),
  cpf: zCpf(),
});

export const updateTenantAdminSchema = tenantAdminSchema.extend({
  userId: z.uuid(),
});
