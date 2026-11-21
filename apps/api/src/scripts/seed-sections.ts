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

const seedNotifications = async (db: SeedDb) => {
  const rows = [
    {
      id: SEED.notifications.diegoNorte,
      tenantId: SEED.tenants.aurora,
      userId: SEED.users.diego,
      branchId: SEED.branches.norte,
      type: 'ORDER_STATUS_CHANGED',
      title: 'Pedido entregue',
      body: 'Seu pedido da filial Norte foi entregue.',
      link: '/notificacoes',
    },
    {
      id: SEED.notifications.diegoCentro,
      tenantId: SEED.tenants.aurora,
      userId: SEED.users.diego,
      branchId: SEED.branches.centro,
      type: 'ORDER_STATUS_CHANGED',
      title: 'Pedido em separação',
      body: 'Seu pedido da filial Centro foi aprovado.',
      link: '/notificacoes',
    },
  ];
  for (const n of rows) {
    await db.notification.upsert({
      where: { id: n.id },
      create: n,
      update: {},
    });
  }
};

/** Feature sections, in dependency order. */
export const sections: Array<(db: SeedDb) => Promise<void>> = [
  seedTenants,
  seedBranchesAndUsers,
  seedNotifications,
];
