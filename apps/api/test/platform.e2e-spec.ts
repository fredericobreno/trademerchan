import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  createApp,
  errorCode,
  gqlClient,
  LOGIN,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';
import { ownerQuery } from './support/db.js';

const CREATE = `mutation ($input: CreateTenantInput!) {
  createTenant(input: $input) { id subdomain status admins { id } }
}`;
const ADMIN_ACTIVE = `mutation ($t: UUID!, $u: UUID!, $a: Boolean!) {
  setTenantAdminActive(tenantId: $t, userId: $u, active: $a) { active }
}`;

describe('platform (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let root: string;

  beforeAll(async () => {
    await seedDatabase();
    app = await createApp();
    gql = gqlClient(app);
    root = (await loginAs(gql, 'root@plataforma.app', { host: 'admin' })).token;
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => vi.useRealTimers());

  const asRoot = <T = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>,
  ) => gql<T>(query, { host: 'admin', token: root, variables });

  const tenantInput = (subdomain: string) => ({
    legalName: 'Nova Empresa Ltda',
    tradeName: 'Nova',
    cnpj: '11.444.777/0001-61',
    subdomain,
  });

  it('creates a tenant and audits it as the SUPER_ADMIN', async () => {
    const res = await asRoot<{ createTenant: { id: string; status: string } }>(
      CREATE,
      { input: tenantInput('nova') },
    );
    expect(res.errors).toBeUndefined();
    expect(res.data.createTenant).toMatchObject({
      status: 'ACTIVE',
      admins: [],
    });
    const { rows } = await ownerQuery(
      'SELECT action, actor_name, actor_role FROM audit_log WHERE tenant_id = $1',
      [res.data.createTenant.id],
    );
    expect(rows).toEqual([
      {
        action: 'tenant.create',
        actor_name: 'Equipe da plataforma (plataforma)',
        actor_role: 'SUPER_ADMIN',
      },
    ]);
  });

  it('rejects reserved, malformed and duplicated subdomains', async () => {
    for (const subdomain of ['admin', 'www', 'api', 'ab', '-abc', 'Abc']) {
      expect(
        errorCode(await asRoot(CREATE, { input: tenantInput(subdomain) })),
      ).toBe('VALIDATION_FAILED');
    }
    const dup = await asRoot(CREATE, { input: tenantInput('aurora') });
    expect(errorCode(dup)).toBe('CONFLICT');
  });

  it('is only reachable by the SUPER_ADMIN on the portal', async () => {
    const { token } = await loginAs(gql, 'ana@aurora.com.br');
    expect(errorCode(await gql('{ tenants { id } }', { token }))).toBe(
      'FORBIDDEN',
    );
    expect(errorCode(await gql('{ tenants { id } }', { host: 'admin' }))).toBe(
      'UNAUTHENTICATED',
    );
  });

  it('suspends and reactivates a tenant', async () => {
    const { cookie } = await loginAs(gql, 'irene@boasafra.com.br', {
      host: 'boasafra',
    });
    await asRoot(
      `mutation ($id: UUID!) { suspendTenant(id: $id) { status } }`,
      {
        id: SEED.tenants.boaSafra,
      },
    );
    const login = await gql(LOGIN, {
      host: 'boasafra',
      variables: { email: 'irene@boasafra.com.br', password: 'Senha123' },
    });
    expect(login.errors?.[0]?.message).toBe('Esta empresa está suspensa.');
    await asRoot(
      `mutation ($id: UUID!) { reactivateTenant(id: $id) { status } }`,
      {
        id: SEED.tenants.boaSafra,
      },
    );
    // Sessions opened before the suspension were revoked.
    const refresh = await gql('mutation { refreshSession { accessToken } }', {
      host: 'boasafra',
      cookie,
    });
    expect(errorCode(refresh)).toBe('UNAUTHENTICATED');
    await loginAs(gql, 'irene@boasafra.com.br', { host: 'boasafra' });
  });

  it('soft deletes a tenant, keeping its data and subdomain', async () => {
    const created = await asRoot<{ createTenant: { id: string } }>(CREATE, {
      input: tenantInput('apagar'),
    });
    const id = created.data.createTenant.id;
    expect(
      (await asRoot(`mutation ($id: UUID!) { deleteTenant(id: $id) }`, { id }))
        .data,
    ).toEqual({ deleteTenant: true });
    expect((await gql('{ health }', { host: 'apagar' })).status).toBe(404);
    const { rows } = await ownerQuery(
      'SELECT deleted_at FROM tenants WHERE id = $1',
      [id],
    );
    expect(rows[0]?.deleted_at).not.toBeNull();
    expect(
      errorCode(await asRoot(CREATE, { input: tenantInput('apagar') })),
    ).toBe('CONFLICT');
  });

  describe('ADMINs', () => {
    it('creates an ADMIN who receives the first access e-mail', async () => {
      const res = await asRoot<{
        createTenantAdmin: { code: number; active: boolean };
      }>(
        `mutation ($input: TenantAdminInput!) { createTenantAdmin(input: $input) { code active } }`,
        {
          input: {
            tenantId: SEED.tenants.aurora,
            name: 'Lia Admin',
            email: 'lia@aurora.com.br',
            cpf: '529.982.247-25',
          },
        },
      );
      expect(res.errors).toBeUndefined();
      expect(res.data.createTenantAdmin).toEqual({ code: 9, active: true });
      const { rows } = await ownerQuery(
        "SELECT purpose FROM password_tokens pt JOIN users u ON u.id = pt.user_id WHERE u.email = 'lia@aurora.com.br'",
      );
      expect(rows).toEqual([{ purpose: 'FIRST_ACCESS' }]);
    });

    it('keeps at least one active ADMIN, even with concurrent requests', async () => {
      const t = SEED.tenants.boaSafra;
      // Boa Safra has one ADMIN (Irene): cannot deactivate her.
      const only = await asRoot(ADMIN_ACTIVE, {
        t,
        u: SEED.users.irene,
        a: false,
      });
      expect(errorCode(only)).toBe('BUSINESS_RULE');
      expect(only.errors?.[0]?.message).toBe(
        'A empresa precisa ter pelo menos 1 ADMIN ativo.',
      );

      // Aurora: deactivate Lia (created above) so two remain, then race.
      const lia = await ownerQuery<{ id: string }>(
        "SELECT id FROM users WHERE email = 'lia@aurora.com.br'",
      );
      await asRoot(ADMIN_ACTIVE, {
        t: SEED.tenants.aurora,
        u: lia.rows[0]?.id,
        a: false,
      });
      const results = await Promise.all([
        asRoot(ADMIN_ACTIVE, {
          t: SEED.tenants.aurora,
          u: SEED.users.ana,
          a: false,
        }),
        asRoot(ADMIN_ACTIVE, {
          t: SEED.tenants.aurora,
          u: SEED.users.hugo,
          a: false,
        }),
      ]);
      expect(results.filter((r) => !r.errors)).toHaveLength(1);
      expect(
        results.filter((r) => errorCode(r) === 'BUSINESS_RULE'),
      ).toHaveLength(1);
      const active = await ownerQuery(
        'SELECT count(*)::int AS n FROM users WHERE tenant_id = $1 AND is_admin AND active',
        [SEED.tenants.aurora],
      );
      expect(active.rows[0]?.n).toBe(1);
      await ownerQuery('UPDATE users SET active = true WHERE id IN ($1, $2)', [
        SEED.users.ana,
        SEED.users.hugo,
      ]);
    });
  });

  describe('opening a tenant', () => {
    const OPEN = `mutation ($id: UUID!) { openTenant(id: $id) { url } }`;
    const EXCHANGE = `mutation ($code: String!) { exchangeAccessCode(code: $code) { accessToken } }`;

    const codeOf = (url: string) =>
      new URL(url).searchParams.get('code') as string;

    it('trades a single-use code for a SUPER_ADMIN session in the tenant', async () => {
      const open = await asRoot<{ openTenant: { url: string } }>(OPEN, {
        id: SEED.tenants.aurora,
      });
      expect(open.data.openTenant.url).toMatch(
        /^http:\/\/aurora\.localhost:5173\/acesso-plataforma\?code=/,
      );
      const code = codeOf(open.data.openTenant.url);
      const res = await gql<{ exchangeAccessCode: { accessToken: string } }>(
        EXCHANGE,
        {
          variables: { code },
        },
      );
      expect(res.errors).toBeUndefined();
      const me = await gql('{ me { role branchId isAdmin platform } }', {
        token: res.data.exchangeAccessCode.accessToken,
      });
      expect(me.data.me).toEqual({
        role: 'SUPER_ADMIN',
        branchId: null,
        isAdmin: true,
        platform: false,
      });
      expect(errorCode(await gql(EXCHANGE, { variables: { code } }))).toBe(
        'BUSINESS_RULE',
      );
    });

    it('rejects expired codes and codes of another tenant', async () => {
      const open = await asRoot<{ openTenant: { url: string } }>(OPEN, {
        id: SEED.tenants.aurora,
      });
      const code = codeOf(open.data.openTenant.url);
      expect(
        errorCode(
          await gql(EXCHANGE, { host: 'boasafra', variables: { code } }),
        ),
      ).toBe('BUSINESS_RULE');
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 61_000);
      expect(errorCode(await gql(EXCHANGE, { variables: { code } }))).toBe(
        'BUSINESS_RULE',
      );
    });
  });
});
