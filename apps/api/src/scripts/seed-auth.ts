import { hashPassword } from '../features/auth/crypto.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { SEED, SEED_PASSWORD } from './seed-ids.js';

const { tenants, groups, branches, users } = SEED;

export const seedBranchesAndUsers = async (db: PrismaClient) => {
  const passwordHash = await hashPassword(SEED_PASSWORD);

  await db.platformUser.upsert({
    where: { id: SEED.platformUser },
    create: {
      id: SEED.platformUser,
      name: 'Equipe da plataforma',
      email: 'root@plataforma.app',
      passwordHash,
    },
    update: { passwordHash, failedLoginCount: 0, lockedUntil: null },
  });

  const groupRows = [
    { id: groups.capital, tenantId: tenants.aurora, code: 1, name: 'Capital' },
    {
      id: groups.interior,
      tenantId: tenants.aurora,
      code: 2,
      name: 'Interior',
    },
  ];
  for (const g of groupRows) {
    await db.branchGroup.upsert({ where: { id: g.id }, create: g, update: g });
  }

  const branchRows = [
    {
      id: branches.centro,
      tenantId: tenants.aurora,
      code: 1,
      name: 'Centro',
      cnpj: '11222333000262',
      zipCode: '60150160',
      street: 'Av. Santos Dumont',
      number: '1500',
      district: 'Aldeota',
      city: 'Fortaleza',
      state: 'CE',
      groupId: groups.capital,
      active: true,
    },
    {
      id: branches.norte,
      tenantId: tenants.aurora,
      code: 2,
      name: 'Norte',
      zipCode: '60325000',
      street: 'Rua Padre Valdevino',
      number: '300',
      district: 'Centro',
      city: 'Fortaleza',
      state: 'CE',
      groupId: groups.capital,
      active: true,
    },
    {
      id: branches.sobral,
      tenantId: tenants.aurora,
      code: 3,
      name: 'Sobral',
      cnpj: '11222333000343',
      zipCode: '62010000',
      street: 'Av. John Sanford',
      number: '900',
      district: 'Junco',
      city: 'Sobral',
      state: 'CE',
      groupId: groups.interior,
      active: true,
    },
    {
      id: branches.juazeiro,
      tenantId: tenants.aurora,
      code: 4,
      name: 'Juazeiro',
      zipCode: '63010000',
      street: 'Rua São Pedro',
      number: '120',
      district: 'Centro',
      city: 'Juazeiro do Norte',
      state: 'CE',
      active: false,
      deactivatedAt: new Date('2026-06-01T12:00:00Z'),
    },
    {
      id: branches.boaSafraSede,
      tenantId: tenants.boaSafra,
      code: 1,
      name: 'Sede',
      active: true,
    },
    {
      id: branches.horizonteSede,
      tenantId: tenants.horizonte,
      code: 1,
      name: 'Sede',
      active: true,
    },
  ];
  for (const b of branchRows) {
    await db.branch.upsert({ where: { id: b.id }, create: b, update: b });
  }

  type SeedUser = {
    id: string;
    tenantId: string;
    code: number;
    name: string;
    email: string;
    cpf: string;
    isAdmin?: boolean;
    active?: boolean;
    memberships?: {
      branchId: string;
      role: 'OPERATOR' | 'BACK_OFFICE' | 'BRANCH_ADMIN';
    }[];
  };
  const userRows: SeedUser[] = [
    {
      id: users.ana,
      tenantId: tenants.aurora,
      code: 1,
      name: 'Ana Ribeiro',
      email: 'ana@aurora.com.br',
      cpf: '11144477735',
      isAdmin: true,
    },
    {
      id: users.bruno,
      tenantId: tenants.aurora,
      code: 2,
      name: 'Bruno Costa',
      email: 'bruno@aurora.com.br',
      cpf: '52998224725',
      memberships: [{ branchId: branches.centro, role: 'BRANCH_ADMIN' }],
    },
    {
      id: users.carla,
      tenantId: tenants.aurora,
      code: 3,
      name: 'Carla Mendes',
      email: 'carla@aurora.com.br',
      cpf: '39053344705',
      memberships: [{ branchId: branches.centro, role: 'BACK_OFFICE' }],
    },
    {
      id: users.diego,
      tenantId: tenants.aurora,
      code: 4,
      name: 'Diego Souza',
      email: 'diego@aurora.com.br',
      cpf: '15350946056',
      memberships: [
        { branchId: branches.centro, role: 'OPERATOR' },
        { branchId: branches.norte, role: 'OPERATOR' },
      ],
    },
    {
      id: users.eva,
      tenantId: tenants.aurora,
      code: 5,
      name: 'Eva Lima',
      email: 'eva@aurora.com.br',
      cpf: '71428793860',
      memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
    },
    {
      id: users.fabio,
      tenantId: tenants.aurora,
      code: 6,
      name: 'Fábio Nunes',
      email: 'fabio@aurora.com.br',
      cpf: '86288366757',
      memberships: [
        { branchId: branches.centro, role: 'OPERATOR' },
        { branchId: branches.norte, role: 'BRANCH_ADMIN' },
      ],
    },
    {
      id: users.gabi,
      tenantId: tenants.aurora,
      code: 7,
      name: 'Gabi Rocha',
      email: 'gabi@aurora.com.br',
      cpf: '45317828791',
      active: false,
      memberships: [{ branchId: branches.centro, role: 'OPERATOR' }],
    },
    {
      id: users.hugo,
      tenantId: tenants.aurora,
      code: 8,
      name: 'Hugo Prado',
      email: 'hugo@aurora.com.br',
      cpf: '02242574043',
      isAdmin: true,
    },
    {
      id: users.irene,
      tenantId: tenants.boaSafra,
      code: 1,
      name: 'Irene Farias',
      email: 'irene@boasafra.com.br',
      cpf: '74682489070',
      isAdmin: true,
    },
    {
      id: users.joao,
      tenantId: tenants.horizonte,
      code: 1,
      name: 'João Alves',
      email: 'joao@horizonte.com.br',
      cpf: '60178426091',
      isAdmin: true,
    },
  ];
  for (const { memberships = [], ...u } of userRows) {
    const data = {
      ...u,
      isAdmin: u.isAdmin ?? false,
      active: u.active ?? true,
      deactivatedAt:
        u.active === false ? new Date('2026-07-01T12:00:00Z') : null,
      passwordHash,
      failedLoginCount: 0,
      lockedUntil: null,
    };
    await db.user.upsert({ where: { id: u.id }, create: data, update: data });
    for (const m of memberships) {
      await db.membership.upsert({
        where: { userId_branchId: { userId: u.id, branchId: m.branchId } },
        create: { tenantId: u.tenantId, userId: u.id, ...m },
        update: { role: m.role },
      });
    }
  }
};
