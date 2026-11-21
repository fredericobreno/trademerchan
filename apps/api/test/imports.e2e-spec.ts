import type { INestApplication } from '@nestjs/common';
import { IMPORT_SHEETS } from 'shared';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { buildTemplate } from '../src/features/imports/template.js';
import { createApp, gqlClient, loginAs, seedDatabase } from './support/app.js';
import { ownerQuery } from './support/db.js';

type Rows = Partial<
  Record<
    (typeof IMPORT_SHEETS)[number]['key'],
    Record<string, string | number>[]
  >
>;

/** The real template with the example rows, plus these rows. */
const workbook = async (rows: Rows) => {
  const wb = buildTemplate();
  for (const sheet of IMPORT_SHEETS) {
    const ws = wb.getWorksheet(sheet.name);
    // Row 1: headers; row 2: example. Dropdowns make later rows "exist", so
    // write by index instead of appending.
    (rows[sheet.key] ?? []).forEach((values, i) => {
      sheet.columns.forEach((c, j) => {
        const cell = ws?.getCell(i + 3, j + 1);
        if (cell) cell.value = values[c.key] ?? null;
      });
    });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
};

const VALID: Rows = {
  groups: [{ code: 3, name: 'Litoral' }],
  branches: [
    {
      code: 5,
      name: 'Aquiraz',
      group: 3,
      cnpj: '11.444.777/0001-61',
      zipCode: '61700-000',
      city: 'Aquiraz',
      state: 'CE',
    },
    { code: 2, name: 'Norte Renomeada' },
  ],
  brands: [{ code: 6, name: 'Praia' }],
  products: [
    {
      code: 301,
      name: 'Castanha — 1 kg',
      brand: 6,
      description: 'Pacote',
      dimensions: '20 x 10 cm',
    },
  ],
  stock: [
    { branch: 5, product: 301, quantity: 10, location: 'P-1', minimum: 5 },
  ],
  clients: [
    {
      code: 6,
      branch: 5,
      cnpj: '78.901.234/0001-05',
      legalName: 'Mercado Aquiraz Ltda',
      state: 'CE',
    },
  ],
  users: [
    {
      code: 20,
      name: 'Rui Lima',
      email: 'rui@aurora.com.br',
      cpf: '529.982.247-25',
      branch: 1,
      role: 'OPERATOR',
    },
    {
      code: 20,
      name: 'Rui Lima',
      email: 'rui@aurora.com.br',
      cpf: '529.982.247-25',
      branch: 5,
      role: 'BACK_OFFICE',
    },
  ],
};

describe('spreadsheet import (e2e)', () => {
  let app: INestApplication<App>;
  let ana: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    ana = (await loginAs(gqlClient(app), 'ana@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const upload = (buffer: Buffer, token = ana, name = 'importacao.xlsx') =>
    request(app.getHttpServer())
      .post('/imports')
      .set('Host', 'aurora.localhost')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', buffer, name);

  const counts = async () => {
    const { rows } = await ownerQuery<Record<string, number>>(
      `SELECT (SELECT count(*)::int FROM branches) AS branches,
              (SELECT count(*)::int FROM products) AS products,
              (SELECT count(*)::int FROM stock_ledger) AS ledger,
              (SELECT count(*)::int FROM users) AS users`,
    );
    return rows[0];
  };

  it('only lets the ADMIN in the company context import', async () => {
    const bruno = (await loginAs(gqlClient(app), 'bruno@aurora.com.br')).token;
    expect((await upload(await workbook({}), bruno)).status).toBe(403);
    expect((await upload(await workbook({}), 'invalid')).status).toBe(401);
    expect((await upload(Buffer.from('x'), ana, 'a.csv')).status).toBe(400);
  });

  it('reports every error by sheet, row and column, writing nothing', async () => {
    const before = await counts();
    const res = await upload(
      await workbook({
        ...VALID,
        products: [
          { code: 301, name: 'Castanha', brand: 4 },
          { code: 302, name: 'Sem marca', brand: 99 },
        ],
        clients: [
          {
            code: 7,
            branch: 1,
            cnpj: '23.456.789/0001-95',
            legalName: 'Duplicado',
          },
        ],
        users: [
          {
            code: 20,
            name: 'Rui',
            email: 'rui@aurora.com.br',
            cpf: '529.982.247-25',
            branch: 1,
            role: 'OPERATOR',
          },
          {
            code: 20,
            name: 'Rui Outro',
            email: 'rui@aurora.com.br',
            cpf: '529.982.247-25',
            branch: 5,
            role: 'ADMIN',
          },
        ],
      }),
    );
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        {
          sheet: 'Produtos',
          row: 3,
          column: 'Marca*',
          message: 'Produto da empresa só aceita marca da empresa.',
        },
        {
          sheet: 'Produtos',
          row: 4,
          column: 'Marca*',
          message: 'Marca não encontrada.',
        },
        {
          sheet: 'Usuários',
          row: 4,
          column: 'Papel*',
          message: 'Papel inválido: use BRANCH_ADMIN, BACK_OFFICE ou OPERATOR.',
        },
      ]),
    );
    expect(await counts()).toEqual(before);
  });

  it('checks consistency of users and CNPJ uniqueness', async () => {
    const res = await upload(
      await workbook({
        ...VALID,
        clients: [
          {
            code: 7,
            branch: 1,
            cnpj: '23.456.789/0001-95',
            legalName: 'Duplicado',
          },
        ],
        users: [
          {
            code: 20,
            name: 'Rui',
            email: 'rui@aurora.com.br',
            cpf: '529.982.247-25',
            branch: 1,
            role: 'OPERATOR',
          },
          {
            code: 20,
            name: 'Rui Outro',
            email: 'rui@aurora.com.br',
            cpf: '529.982.247-25',
            branch: 5,
            role: 'OPERATOR',
          },
        ],
      }),
    );
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        {
          sheet: 'Clientes',
          row: 3,
          column: 'CNPJ*',
          message: 'CNPJ já cadastrado no cliente 1.',
        },
        {
          sheet: 'Usuários',
          row: 4,
          column: 'Nome*',
          message: 'Diferente da linha 3 do mesmo usuário.',
        },
      ]),
    );
  });

  it('rejects stock below what orders reserved', async () => {
    // Arroz (101) in Centro (1): 20 reserved by the seeded orders.
    const res = await upload(
      await workbook({ stock: [{ branch: 1, product: 101, quantity: 10 }] }),
    );
    expect(res.body.errors).toEqual([
      {
        sheet: 'Estoque',
        row: 3,
        column: 'Quantidade*',
        message:
          'A quantidade não pode ficar abaixo do reservado por pedidos (20).',
      },
    ]);
  });

  it('imports a valid file in one go and is safe to import again', async () => {
    const file = await workbook(VALID);
    const res = await upload(file);
    expect(res.body).toEqual({
      ok: true,
      summary: [
        { sheet: 'Grupos', created: 1, updated: 0 },
        { sheet: 'Filiais', created: 1, updated: 1 },
        { sheet: 'Marcas', created: 1, updated: 0 },
        { sheet: 'Produtos', created: 1, updated: 0 },
        { sheet: 'Estoque', created: 1, updated: 0 },
        { sheet: 'Clientes', created: 1, updated: 0 },
        { sheet: 'Usuários', created: 1, updated: 0 },
      ],
    });
    const { rows: ledger } = await ownerQuery(
      `SELECT l.type, l.on_hand_after, b.minimum, b.location FROM stock_ledger l
       JOIN products p ON p.id = l.product_id
       JOIN stock_balances b ON b.product_id = l.product_id AND b.branch_id = l.branch_id
       WHERE p.code = 301`,
    );
    expect(ledger).toEqual([
      { type: 'IMPORT', on_hand_after: 10, minimum: 5, location: 'P-1' },
    ]);
    const { rows: memberships } = await ownerQuery(
      `SELECT m.role FROM memberships m JOIN users u ON u.id = m.user_id WHERE u.code = 20 ORDER BY m.role`,
    );
    expect(memberships.map((m) => m.role)).toEqual(['OPERATOR', 'BACK_OFFICE']);
    const { rows: renamed } = await ownerQuery(
      'SELECT name FROM branches WHERE code = 2',
    );
    expect(renamed[0]?.name).toBe('Norte Renomeada');

    const before = await counts();
    const again = await upload(file);
    expect(again.body.ok).toBe(true);
    expect(again.body.summary[0]).toEqual({
      sheet: 'Grupos',
      created: 0,
      updated: 1,
    });
    expect(await counts()).toEqual(before);
  });
});
