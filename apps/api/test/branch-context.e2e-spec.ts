import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  errorCode,
  gqlClient,
  loginAs,
  SEED,
  SELECT_BRANCH,
  seedDatabase,
} from './support/app.js';
import { ownerQuery } from './support/db.js';

const ME = '{ me { branchId role } }';
const REFRESH = 'mutation { refreshSession { accessToken } }';

describe('branch context (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  const { branches } = SEED;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const select = (
    session: { token: string; cookie: string },
    id: string | null,
  ) =>
    gql<{ selectBranch: { accessToken: string } }>(SELECT_BRANCH, {
      token: session.token,
      cookie: session.cookie,
      variables: { id },
    });

  it('lets a multi-branch user pick one of their branches', async () => {
    const diego = await loginAs(gql, 'diego@aurora.com.br');
    const res = await select(diego, branches.norte);
    expect(res.errors).toBeUndefined();
    const me = await gql(ME, { token: res.data.selectBranch.accessToken });
    expect(me.data.me).toEqual({ branchId: branches.norte, role: 'OPERATOR' });
  });

  it('keeps the selected branch across refreshes', async () => {
    const diego = await loginAs(gql, 'diego@aurora.com.br');
    const selected = await select(diego, branches.norte);
    const refreshed = await gql<{ refreshSession: { accessToken: string } }>(
      REFRESH,
      { cookie: selected.cookie },
    );
    const me = await gql(ME, {
      token: refreshed.data.refreshSession.accessToken,
    });
    expect(me.data.me).toMatchObject({ branchId: branches.norte });
  });

  it('refuses a branch without membership, an inactive branch and the company context', async () => {
    const diego = await loginAs(gql, 'diego@aurora.com.br');
    expect(errorCode(await select(diego, branches.sobral))).toBe('FORBIDDEN');
    expect(errorCode(await select(diego, null))).toBe('FORBIDDEN');
    await ownerQuery(
      "INSERT INTO memberships (id, tenant_id, user_id, branch_id, role, updated_at) VALUES (gen_random_uuid(), $1, $2, $3, 'OPERATOR', now())",
      [SEED.tenants.aurora, SEED.users.diego, branches.juazeiro],
    );
    expect(errorCode(await select(diego, branches.juazeiro))).toBe('FORBIDDEN');
  });

  it('lets the ADMIN enter any branch, inactive ones too, and the company', async () => {
    const ana = await loginAs(gql, 'ana@aurora.com.br');
    const inactive = await select(ana, branches.juazeiro);
    expect(inactive.errors).toBeUndefined();
    const me = await gql(ME, { token: inactive.data.selectBranch.accessToken });
    expect(me.data.me).toEqual({ branchId: branches.juazeiro, role: 'ADMIN' });
    const company = await select(
      {
        token: inactive.data.selectBranch.accessToken,
        cookie: inactive.cookie as string,
      },
      null,
    );
    expect(company.errors).toBeUndefined();
  });

  it('uses the role of the selected branch', async () => {
    const fabio = await loginAs(gql, 'fabio@aurora.com.br');
    const norte = await select(fabio, branches.norte);
    expect(
      (await gql(ME, { token: norte.data.selectBranch.accessToken })).data.me,
    ).toMatchObject({ role: 'BRANCH_ADMIN' });
    const centro = await select(fabio, branches.centro);
    expect(
      (await gql(ME, { token: centro.data.selectBranch.accessToken })).data.me,
    ).toMatchObject({ role: 'OPERATOR' });
  });

  it('blocks a user of a branch deactivated after login', async () => {
    const carla = await loginAs(gql, 'carla@aurora.com.br');
    await ownerQuery('UPDATE branches SET active = false WHERE id = $1', [
      branches.centro,
    ]);
    const res = await gql(ME, { token: carla.token });
    expect(errorCode(res)).toBe('UNAUTHENTICATED');
    await ownerQuery('UPDATE branches SET active = true WHERE id = $1', [
      branches.centro,
    ]);
  });
});
