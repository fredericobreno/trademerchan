import type { PrismaClient } from '../generated/prisma/client.js';
import { seedBranchesAndUsers } from './seed-auth.js';
import { SEED } from './seed-ids.js';

export type SeedDb = PrismaClient;

const seedTenants = async (db: SeedDb) => {
  const tenants = [
    {
      id: SEED.tenants.aurora,
      legalName: 'Aurora Distribuidora Ltda',
      tradeName: 'Aurora',
      cnpj: '11222333000181',
      subdomain: 'aurora',
      appName: 'Aurora Vendas',
      primaryColor: '#c2410c',
      secondaryColor: '#1e3a8a',
    },
    {
      id: SEED.tenants.boaSafra,
      legalName: 'Boa Safra Alimentos SA',
      tradeName: 'Boa Safra',
      cnpj: '45723174000110',
      subdomain: 'boasafra',
      appName: 'Boa Safra',
      primaryColor: '#15803d',
      secondaryColor: '#a16207',
    },
    {
      id: SEED.tenants.horizonte,
      legalName: 'Horizonte Comércio Ltda',
      tradeName: 'Horizonte',
      cnpj: '19131243000197',
      subdomain: 'horizonte',
      appName: 'Horizonte',
      primaryColor: '#7c3aed',
      secondaryColor: '#334155',
      status: 'SUSPENDED' as const,
    },
  ];
  for (const t of tenants) {
    await db.tenant.upsert({ where: { id: t.id }, create: t, update: t });
  }
};

/** Feature sections, in dependency order. */
export const sections: Array<(db: SeedDb) => Promise<void>> = [
  seedTenants,
  seedBranchesAndUsers,
];
