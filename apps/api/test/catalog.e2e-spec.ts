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

const { brands, products, branches, tenants } = SEED;

const CREATE_PRODUCT = `mutation ($input: ProductInput!) {
  createProduct(input: $input) { id code branchId brand { name } editable }
}`;
const PRODUCTS = `{ products(status: ALL) { code branchName editable } }`;

describe('brands and products (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let ana: string;
  let bruno: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    ana = (await loginAs(gql, 'ana@aurora.com.br')).token;
    bruno = (await loginAs(gql, 'bruno@aurora.com.br')).token;
  });

  afterAll(async () => {
    await app.close();
  });

  const product = (code: number, brandId: string) => ({
    code,
    name: `Produto ${code}`,
    brandId,
  });

  it('scopes lists: company sees company items, a branch sees both', async () => {
    const company = await gql<{ products: { code: number }[] }>(PRODUCTS, {
      token: ana,
    });
    expect(company.data.products.map((p) => p.code)).toEqual([
      101, 102, 103, 104, 105, 106, 107, 108,
    ]);
    const centro = await gql<{
      products: { code: number; editable: boolean }[];
    }>(PRODUCTS, {
      token: bruno,
    });
    expect(centro.data.products.map((p) => p.code)).toContain(201);
    expect(centro.data.products.find((p) => p.code === 101)?.editable).toBe(
      false,
    );
    expect(centro.data.products.find((p) => p.code === 201)?.editable).toBe(
      true,
    );
    const fabio = await sessionIn(gql, 'fabio@aurora.com.br', branches.norte);
    const norte = await gql<{ products: { code: number }[] }>(PRODUCTS, {
      token: fabio.token,
    });
    expect(norte.data.products.map((p) => p.code)).not.toContain(201);
  });

  it('company products only use company brands', async () => {
    const ok = await gql(CREATE_PRODUCT, {
      token: ana,
      variables: { input: product(109, brands.aurora) },
    });
    expect(ok.errors).toBeUndefined();
    expect(ok.data.createProduct).toMatchObject({
      branchId: null,
      editable: true,
    });
    const branchBrand = await gql(CREATE_PRODUCT, {
      token: ana,
      variables: { input: product(110, brands.doceLar) },
    });
    expect(errorCode(branchBrand)).toBe('VALIDATION_FAILED');
  });

  it('branch products use company brands or brands of the same branch', async () => {
    const own = await gql(CREATE_PRODUCT, {
      token: bruno,
      variables: { input: product(203, brands.doceLar) },
    });
    expect(own.data.createProduct).toMatchObject({ branchId: branches.centro });
    const company = await gql(CREATE_PRODUCT, {
      token: bruno,
      variables: { input: product(204, brands.sabor) },
    });
    expect(company.errors).toBeUndefined();
    const fabio = await sessionIn(gql, 'fabio@aurora.com.br', branches.norte);
    const other = await gql(CREATE_PRODUCT, {
      token: fabio.token,
      variables: { input: product(205, brands.doceLar) },
    });
    expect(errorCode(other)).toBe('VALIDATION_FAILED');
    const inactive = await gql(CREATE_PRODUCT, {
      token: bruno,
      variables: { input: product(206, brands.antiga) },
    });
    expect(errorCode(inactive)).toBe('VALIDATION_FAILED');
  });

  it('BRANCH_ADMIN cannot change company items nor brands of another branch', async () => {
    const deactivate = await gql(
      `mutation ($id: UUID!) { setProductActive(id: $id, active: false) { active } }`,
      { token: bruno, variables: { id: products.arroz } },
    );
    expect(errorCode(deactivate)).toBe('FORBIDDEN');
    const brand = await gql(
      `mutation ($id: UUID!) { updateBrand(id: $id, input: { code: 1, name: "X" }) { id } }`,
      { token: bruno, variables: { id: brands.aurora } },
    );
    expect(errorCode(brand)).toBe('FORBIDDEN');
  });

  it('OPERATOR and BACK_OFFICE read but do not manage', async () => {
    const eva = await loginAs(gql, 'eva@aurora.com.br');
    expect((await gql(PRODUCTS, { token: eva.token })).errors).toBeUndefined();
    const res = await gql(CREATE_PRODUCT, {
      token: eva.token,
      variables: { input: product(207, brands.aurora) },
    });
    expect(errorCode(res)).toBe('FORBIDDEN');
  });

  it('the ADMIN deactivates a company product, codes stay taken', async () => {
    const res = await gql(
      `mutation ($id: UUID!) { setProductActive(id: $id, active: false) { active } }`,
      { token: ana, variables: { id: products.cafe } },
    );
    expect(res.data).toEqual({ setProductActive: { active: false } });
    const dup = await gql(CREATE_PRODUCT, {
      token: ana,
      variables: { input: product(104, brands.aurora) },
    });
    expect(errorCode(dup)).toBe('CONFLICT');
  });

  it('stores only image keys of the tenant and returns the public URL', async () => {
    const key = `tenants/${tenants.aurora}/brand_image/a.png`;
    const res = await gql<{ updateBrand: { imageUrl: string } }>(
      `mutation ($id: UUID!, $k: String) { updateBrand(id: $id, input: { code: 1, name: "Aurora", imageKey: $k }) { imageUrl } }`,
      { token: ana, variables: { id: brands.aurora, k: key } },
    );
    expect(res.data.updateBrand.imageUrl).toBe(
      `http://localhost:8333/trademerchan/${key}`,
    );
    const foreign = await gql(
      `mutation ($id: UUID!, $k: String) { updateBrand(id: $id, input: { code: 1, name: "Aurora", imageKey: $k }) { imageUrl } }`,
      {
        token: ana,
        variables: {
          id: brands.aurora,
          k: `tenants/${tenants.boaSafra}/brand_image/a.png`,
        },
      },
    );
    expect(errorCode(foreign)).toBe('VALIDATION_FAILED');
  });
});
