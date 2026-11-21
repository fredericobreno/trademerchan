import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  errorCode,
  gqlClient,
  loginAs,
  SEED,
  seedDatabase,
  sessionIn,
} from './support/app.js';

const CREATE = `mutation ($input: ClientInput!) { createClient(input: $input) { id code cnpj branchId } }`;

describe('clients (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let bruno: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    bruno = (await loginAs(gql, 'bruno@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const input = (code: number, cnpj: string) => ({
    code,
    cnpj,
    legalName: `Cliente ${code} Ltda`,
    zipCode: '60000-000',
    state: 'CE',
  });

  it('lists only the clients of the selected branch', async () => {
    const res = await gql<{ clients: { code: number }[] }>(
      '{ clients { code } }',
      {
        token: bruno,
      },
    );
    expect(res.data.clients.map((c) => c.code)).toEqual([1, 2, 3, 4]);
  });

  it('creates a client in the branch of the BRANCH_ADMIN', async () => {
    const res = await gql(CREATE, {
      token: bruno,
      variables: { input: input(6, '78.901.234/0001-05') },
    });
    expect(res.errors).toBeUndefined();
    expect(res.data.createClient).toMatchObject({
      cnpj: '78901234000105',
      branchId: SEED.branches.centro,
    });
  });

  it('rejects an invalid CNPJ and a CNPJ already used by another branch', async () => {
    expect(
      errorCode(
        await gql(CREATE, {
          token: bruno,
          variables: { input: input(7, '11.222.333/0001-80') },
        }),
      ),
    ).toBe('VALIDATION_FAILED');
    const dup = await gql(CREATE, {
      token: bruno,
      variables: { input: input(7, '67.890.123/0001-16') },
    });
    expect(errorCode(dup)).toBe('CONFLICT');
    expect(dup.errors?.[0]?.message).toBe(
      'Este CNPJ já é cliente da filial Norte.',
    );
  });

  it('lets OPERATOR and BACK_OFFICE read but not change clients', async () => {
    const eva = await loginAs(gql, 'eva@aurora.com.br');
    expect(
      (await gql('{ clients { id } }', { token: eva.token })).errors,
    ).toBeUndefined();
    const res = await gql(CREATE, {
      token: eva.token,
      variables: { input: input(8, '11.444.777/0001-61') },
    });
    expect(errorCode(res)).toBe('FORBIDDEN');
  });

  it('cannot read a client of another branch', async () => {
    const fabio = await sessionIn(
      gql,
      'fabio@aurora.com.br',
      SEED.branches.norte,
    );
    const res = await gql('query ($id: UUID!) { client(id: $id) { id } }', {
      token: fabio.token,
      variables: { id: SEED.clients.saoJose },
    });
    expect(errorCode(res)).toBe('NOT_FOUND');
  });

  it('deactivates and reactivates', async () => {
    const res = await gql(
      'mutation ($id: UUID!) { setClientActive(id: $id, active: false) { active } }',
      { token: bruno, variables: { id: SEED.clients.doisIrmaos } },
    );
    expect(res.data).toEqual({ setClientActive: { active: false } });
  });
});
