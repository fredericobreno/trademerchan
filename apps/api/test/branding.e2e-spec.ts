import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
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

const BRANDING =
  '{ tenantBranding { appName primaryColor suspended logoUrl } }';
const UPDATE = `mutation ($input: UpdateBrandingInput!) {
  updateBranding(input: $input) { appName primaryColor secondaryColor logoUrl }
}`;

describe('white-label (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the branding before login, also for suspended tenants', async () => {
    expect((await gql(BRANDING)).data).toEqual({
      tenantBranding: {
        appName: 'Aurora Vendas',
        primaryColor: '#c2410c',
        suspended: false,
        logoUrl: null,
      },
    });
    expect((await gql(BRANDING, { host: 'horizonte' })).data).toMatchObject({
      tenantBranding: { suspended: true },
    });
  });

  it('lets the ADMIN change it in the company context only', async () => {
    const ana = await loginAs(gql, 'ana@aurora.com.br');
    const logoKey = `tenants/${SEED.tenants.aurora}/tenant_logo/logo.png`;
    const res = await gql(UPDATE, {
      token: ana.token,
      variables: {
        input: {
          appName: 'Aurora App',
          primaryColor: '#1D4ED8',
          secondaryColor: '#f59e0b',
          logoKey,
        },
      },
    });
    expect(res.errors).toBeUndefined();
    expect(res.data).toMatchObject({
      updateBranding: {
        appName: 'Aurora App',
        primaryColor: '#1d4ed8',
        logoUrl: `http://localhost:8333/trademerchan/${logoKey}`,
      },
    });

    const bruno = await loginAs(gql, 'bruno@aurora.com.br');
    const forbidden = await gql(UPDATE, {
      token: bruno.token,
      variables: {
        input: {
          appName: 'X',
          primaryColor: '#000000',
          secondaryColor: '#000000',
        },
      },
    });
    expect(errorCode(forbidden)).toBe('FORBIDDEN');

    const inBranch = await sessionIn(
      gql,
      'ana@aurora.com.br',
      SEED.branches.centro,
    );
    const branchCtx = await gql(UPDATE, {
      token: inBranch.token,
      variables: {
        input: {
          appName: 'X',
          primaryColor: '#000000',
          secondaryColor: '#000000',
        },
      },
    });
    expect(errorCode(branchCtx)).toBe('FORBIDDEN');
  });

  it('validates colors and image keys', async () => {
    const { token } = await loginAs(gql, 'ana@aurora.com.br');
    const badColor = await gql(UPDATE, {
      token,
      variables: {
        input: { appName: 'A', primaryColor: 'red', secondaryColor: '#000000' },
      },
    });
    expect(errorCode(badColor)).toBe('VALIDATION_FAILED');
    const foreignKey = await gql(UPDATE, {
      token,
      variables: {
        input: {
          appName: 'A',
          primaryColor: '#000000',
          secondaryColor: '#000000',
          logoKey: `tenants/${SEED.tenants.boaSafra}/tenant_logo/x.png`,
        },
      },
    });
    expect(errorCode(foreignKey)).toBe('VALIDATION_FAILED');
  });

  it('serves a manifest per tenant', async () => {
    const res = await request(app.getHttpServer())
      .get('/manifest.webmanifest')
      .set('Host', 'boasafra.localhost');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/manifest\+json/);
    expect(res.body).toMatchObject({
      name: 'Boa Safra',
      theme_color: '#15803d',
      display: 'standalone',
    });
  });
});
