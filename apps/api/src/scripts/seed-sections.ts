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

const seedCatalog = async (db: SeedDb) => {
  const t = SEED.tenants.aurora;
  const b = SEED.brands;
  const brands = [
    {
      id: b.aurora,
      tenantId: t,
      code: 1,
      name: 'Aurora',
      branchId: null,
      active: true,
    },
    {
      id: b.belaVista,
      tenantId: t,
      code: 2,
      name: 'Bela Vista',
      branchId: null,
      active: true,
    },
    {
      id: b.sabor,
      tenantId: t,
      code: 3,
      name: 'Sabor do Sertão',
      branchId: null,
      active: true,
    },
    {
      id: b.doceLar,
      tenantId: t,
      code: 4,
      name: 'Doce Lar',
      branchId: SEED.branches.centro,
      active: true,
    },
    {
      id: b.antiga,
      tenantId: t,
      code: 5,
      name: 'Antiga',
      branchId: null,
      active: false,
    },
  ];
  for (const brand of brands) {
    await db.brand.upsert({
      where: { id: brand.id },
      create: brand,
      update: brand,
    });
  }
  const p = SEED.products;
  const products = [
    [
      p.arroz,
      101,
      'Arroz branco tipo 1 — 5 kg',
      b.aurora,
      null,
      'Fardo com 6 pacotes',
      '40 x 30 x 25 cm',
      true,
    ],
    [
      p.feijao,
      102,
      'Feijão carioca — 1 kg',
      b.aurora,
      null,
      'Fardo com 10 pacotes',
      '35 x 25 x 20 cm',
      true,
    ],
    [
      p.acucar,
      103,
      'Açúcar cristal — 2 kg',
      b.belaVista,
      null,
      'Fardo com 10 pacotes',
      '40 x 30 x 20 cm',
      true,
    ],
    [
      p.cafe,
      104,
      'Café torrado e moído — 500 g',
      b.sabor,
      null,
      'Caixa com 20 pacotes',
      '30 x 30 x 30 cm',
      true,
    ],
    [
      p.oleo,
      105,
      'Óleo de soja — 900 ml',
      b.belaVista,
      null,
      'Caixa com 20 garrafas',
      '45 x 30 x 25 cm',
      true,
    ],
    [
      p.flocao,
      106,
      'Flocão de milho — 500 g',
      b.sabor,
      null,
      'Fardo com 20 pacotes',
      '50 x 30 x 20 cm',
      true,
    ],
    [
      p.macarrao,
      107,
      'Macarrão espaguete — 500 g',
      b.aurora,
      null,
      'Fardo com 20 pacotes',
      '50 x 30 x 15 cm',
      true,
    ],
    [
      p.leite,
      108,
      'Leite em pó — 400 g',
      b.antiga,
      null,
      'Caixa com 24 latas',
      '40 x 30 x 30 cm',
      false,
    ],
    [
      p.doceDeLeite,
      201,
      'Doce de leite caseiro — 400 g',
      b.doceLar,
      SEED.branches.centro,
      'Caixa com 12 potes',
      '30 x 20 x 15 cm',
      true,
    ],
    [
      p.rapadura,
      202,
      'Rapadura — 500 g',
      b.sabor,
      SEED.branches.centro,
      'Caixa com 24 unidades',
      '35 x 25 x 20 cm',
      true,
    ],
  ] as const;
  for (const [
    id,
    code,
    name,
    brandId,
    branchId,
    description,
    dimensions,
    active,
  ] of products) {
    const data = {
      id,
      tenantId: t,
      code,
      name,
      brandId,
      branchId,
      description,
      dimensions,
      active,
    };
    await db.product.upsert({ where: { id }, create: data, update: data });
  }
};

const seedClients = async (db: SeedDb) => {
  const t = SEED.tenants.aurora;
  const c = SEED.clients;
  const { centro, norte } = SEED.branches;
  const rows = [
    [
      c.saoJose,
      1,
      centro,
      '23456789000195',
      'Mercadinho São José Ltda',
      'Mercadinho São José',
      'Rua São José, 120',
      'Joana',
      '(85) 98888-1001',
      true,
    ],
    [
      c.bomPreco,
      2,
      centro,
      '34567890000130',
      'Supermercado Bom Preço Ltda',
      'Bom Preço',
      'Av. Bezerra de Menezes, 900',
      'Marcos',
      '(85) 98888-1002',
      true,
    ],
    [
      c.doisIrmaos,
      3,
      centro,
      '45678901000175',
      'Mercearia Dois Irmãos ME',
      'Dois Irmãos',
      'Rua Padre Mororó, 45',
      'Paulo',
      '(85) 98888-1003',
      true,
    ],
    [
      c.fechado,
      4,
      centro,
      '56789012000100',
      'Empório Fechado Ltda',
      'Empório Fechado',
      'Rua Barão do Rio Branco, 10',
      null,
      null,
      false,
    ],
    [
      c.atacadao,
      5,
      norte,
      '67890123000116',
      'Atacadão do Bairro Ltda',
      'Atacadão do Bairro',
      'Av. Mister Hull, 2000',
      'Rita',
      '(85) 98888-1005',
      true,
    ],
  ] as const;
  for (const [
    id,
    code,
    branchId,
    cnpj,
    legalName,
    tradeName,
    street,
    contactName,
    phone,
    active,
  ] of rows) {
    const data = {
      id,
      tenantId: t,
      code,
      branchId,
      cnpj,
      legalName,
      tradeName,
      street,
      zipCode: '60000000',
      district: 'Centro',
      city: 'Fortaleza',
      state: 'CE',
      contactName,
      phone,
      active,
    };
    await db.client.upsert({ where: { id }, create: data, update: data });
  }
};

/** Feature sections, in dependency order. */
export const sections: Array<(db: SeedDb) => Promise<void>> = [
  seedTenants,
  seedBranchesAndUsers,
  seedNotifications,
  seedCatalog,
  seedClients,
];
