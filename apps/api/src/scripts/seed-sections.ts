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

const seedStock = async (db: SeedDb) => {
  const reasons = [
    [SEED.reasons.perda, 'Perda'],
    [SEED.reasons.quebra, 'Quebra'],
    [SEED.reasons.ajuste, 'Ajuste de inventário'],
  ] as const;
  for (const tenantId of Object.values(SEED.tenants)) {
    for (const [id, name] of reasons) {
      const reasonId = tenantId === SEED.tenants.aurora ? id : undefined;
      await db.exitReason.upsert({
        where: { tenantId_name: { tenantId, name } },
        create: { ...(reasonId ? { id: reasonId } : {}), tenantId, name },
        update: {},
      });
    }
  }

  const { centro, norte, sobral } = SEED.branches;
  const p = SEED.products;
  // [branch, product, on hand, minimum, location] — same as the prototype.
  const balances = [
    [centro, p.arroz, 120, 40, 'A-01-1'],
    [centro, p.feijao, 80, 60, 'A-01-2'],
    [centro, p.acucar, 45, 20, 'A-02-1'],
    [centro, p.cafe, 18, 15, 'B-01-1'],
    [centro, p.oleo, 60, 25, 'B-01-2'],
    [centro, p.flocao, 0, 10, 'B-02-1'],
    [centro, p.macarrao, 200, 50, 'C-01-1'],
    [centro, p.leite, 12, 0, 'C-01-2'],
    [centro, p.doceDeLeite, 30, 10, 'D-01-1'],
    [centro, p.rapadura, 8, 10, 'D-01-2'],
    [norte, p.arroz, 50, 20, 'R1-P1'],
    [norte, p.feijao, 40, 20, 'R1-P2'],
    [norte, p.acucar, 22, 10, 'R2-P1'],
    [norte, p.cafe, 9, 10, 'R2-P2'],
    [norte, p.oleo, 35, 10, 'R3-P1'],
    [norte, p.macarrao, 70, 30, 'R3-P2'],
    [sobral, p.arroz, 90, 30, 'GALPÃO 1'],
    [sobral, p.feijao, 60, 30, 'GALPÃO 1'],
  ] as const;
  const tenantId = SEED.tenants.aurora;
  for (const [branchId, productId, onHand, minimum, location] of balances) {
    const existing = await db.stockBalance.findUnique({
      where: { branchId_productId: { branchId, productId } },
    });
    if (existing) continue;
    await db.stockBalance.create({
      data: { tenantId, branchId, productId, onHand, minimum, location },
    });
    if (onHand > 0) {
      await db.stockLedger.create({
        data: {
          tenantId,
          branchId,
          productId,
          type: 'IMPORT',
          onHandDelta: onHand,
          reservedDelta: 0,
          onHandAfter: onHand,
          reservedAfter: 0,
          note: 'Saldo inicial',
          actorName: 'Importação',
        },
      });
    }
  }
};

const seedOrders = async (db: SeedDb) => {
  const tenantId = SEED.tenants.aurora;
  const branchId = SEED.branches.centro;
  const p = SEED.products;
  const c = SEED.clients;
  const u = SEED.users;
  type Item = [
    productId: string,
    quantity: number,
    approved: number | null,
    unavailable?: boolean,
  ];
  type Step = [
    status: string,
    at: string,
    actor: string,
    justification?: string,
  ];
  const orders: {
    id: string;
    number: number;
    clientId: string;
    operatorId: string;
    status:
      | 'AWAITING_APPROVAL'
      | 'PICKING'
      | 'IN_TRANSIT'
      | 'DELIVERED'
      | 'RETURNED'
      | 'REJECTED';
    note?: string;
    items: Item[];
    steps: Step[];
  }[] = [
    {
      id: SEED.orders.o1,
      number: 1041,
      clientId: c.saoJose,
      operatorId: u.diego,
      status: 'AWAITING_APPROVAL',
      note: 'Entregar pela manhã.',
      items: [
        [p.arroz, 10, null],
        [p.feijao, 20, null],
        [p.flocao, 5, null, true],
      ],
      steps: [['AWAITING_APPROVAL', '2026-11-17T11:12:00Z', 'Diego Souza']],
    },
    {
      id: SEED.orders.o2,
      number: 1040,
      clientId: c.bomPreco,
      operatorId: u.eva,
      status: 'AWAITING_APPROVAL',
      items: [
        [p.arroz, 10, null],
        [p.feijao, 10, null],
        [p.cafe, 6, null],
        [p.oleo, 10, null],
        [p.doceDeLeite, 4, null],
      ],
      steps: [['AWAITING_APPROVAL', '2026-11-17T10:40:00Z', 'Eva Lima']],
    },
    {
      id: SEED.orders.o3,
      number: 1039,
      clientId: c.doisIrmaos,
      operatorId: u.diego,
      status: 'PICKING',
      items: [
        [p.acucar, 10, 10],
        [p.macarrao, 30, 25],
      ],
      steps: [
        ['AWAITING_APPROVAL', '2026-11-16T18:05:00Z', 'Diego Souza'],
        ['PICKING', '2026-11-16T19:00:00Z', 'Carla Mendes'],
      ],
    },
    {
      id: SEED.orders.o4,
      number: 1038,
      clientId: c.saoJose,
      operatorId: u.diego,
      status: 'IN_TRANSIT',
      items: [[p.arroz, 15, 15]],
      steps: [
        ['AWAITING_APPROVAL', '2026-11-15T13:00:00Z', 'Diego Souza'],
        ['PICKING', '2026-11-15T14:00:00Z', 'Carla Mendes'],
        ['IN_TRANSIT', '2026-11-16T11:00:00Z', 'Carla Mendes'],
      ],
    },
    {
      id: SEED.orders.o5,
      number: 1037,
      clientId: c.bomPreco,
      operatorId: u.eva,
      status: 'DELIVERED',
      items: [
        [p.oleo, 20, 20],
        [p.macarrao, 40, 40],
      ],
      steps: [
        ['AWAITING_APPROVAL', '2026-11-13T12:00:00Z', 'Eva Lima'],
        ['PICKING', '2026-11-13T13:00:00Z', 'Carla Mendes'],
        ['IN_TRANSIT', '2026-11-13T17:00:00Z', 'Carla Mendes'],
        ['DELIVERED', '2026-11-14T12:00:00Z', 'Carla Mendes'],
      ],
    },
    {
      id: SEED.orders.o6,
      number: 1036,
      clientId: c.doisIrmaos,
      operatorId: u.diego,
      status: 'REJECTED',
      items: [[p.cafe, 30, null]],
      steps: [
        ['AWAITING_APPROVAL', '2026-11-12T14:00:00Z', 'Diego Souza'],
        [
          'REJECTED',
          '2026-11-12T15:00:00Z',
          'Carla Mendes',
          'Cliente com pendência financeira.',
        ],
      ],
    },
    {
      id: SEED.orders.o7,
      number: 1035,
      clientId: c.saoJose,
      operatorId: u.diego,
      status: 'RETURNED',
      items: [[p.feijao, 10, 10]],
      steps: [
        ['AWAITING_APPROVAL', '2026-11-10T12:00:00Z', 'Diego Souza'],
        ['PICKING', '2026-11-10T13:00:00Z', 'Carla Mendes'],
        ['IN_TRANSIT', '2026-11-10T17:00:00Z', 'Carla Mendes'],
        [
          'RETURNED',
          '2026-11-11T12:00:00Z',
          'Carla Mendes',
          'Cliente recusou: pedido em duplicidade.',
        ],
      ],
    },
  ];
  for (const o of orders) {
    if (await db.order.findUnique({ where: { id: o.id } })) continue;
    await db.order.create({
      data: {
        id: o.id,
        tenantId,
        branchId,
        number: o.number,
        clientId: o.clientId,
        operatorId: o.operatorId,
        status: o.status,
        note: o.note ?? null,
        createdAt: new Date(o.steps[0]?.[1] ?? Date.now()),
        items: {
          create: o.items.map(
            ([productId, quantity, approved, unavailable]) => ({
              tenantId,
              productId,
              quantity,
              approvedQuantity: approved,
              unavailable: unavailable ?? false,
            }),
          ),
        },
        history: {
          create: o.steps.map(([status, at, actorName, justification], i) => ({
            tenantId,
            fromStatus: i === 0 ? null : (o.steps[i - 1]?.[0] as never),
            toStatus: status as never,
            justification: justification ?? null,
            actorName,
            createdAt: new Date(at),
          })),
        },
      },
    });
    if (o.status !== 'AWAITING_APPROVAL') continue;
    for (const [productId, quantity, , unavailable] of o.items) {
      if (unavailable) continue;
      const balance = await db.stockBalance.update({
        where: { branchId_productId: { branchId, productId } },
        data: { reserved: { increment: quantity } },
      });
      await db.stockLedger.create({
        data: {
          tenantId,
          branchId,
          productId,
          type: 'RESERVE',
          onHandDelta: 0,
          reservedDelta: quantity,
          onHandAfter: balance.onHand,
          reservedAfter: balance.reserved,
          orderId: o.id,
          actorName: o.steps[0]?.[2] ?? 'Sistema',
        },
      });
    }
  }
  await db.branch.update({
    where: { id: branchId },
    data: { lastOrderNumber: 1041 },
  });
};

/** Feature sections, in dependency order. */
export const sections: Array<(db: SeedDb) => Promise<void>> = [
  seedTenants,
  seedBranchesAndUsers,
  seedNotifications,
  seedCatalog,
  seedClients,
  seedStock,
  seedOrders,
];
