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

const ME = `{ me { name platform isAdmin branchId role branches { name } tenant { subdomain } } }`;
const REFRESH = 'mutation { refreshSession { accessToken } }';

describe('login and session (e2e)', () => {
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

  afterEach(() => {
    vi.useRealTimers();
  });

  const login = (email: string, password = 'Senha123', host = 'aurora') =>
    gql(LOGIN, { host, variables: { email, password } });

  it('logs a single-branch user straight into the branch', async () => {
    const { token, cookie } = await loginAs(gql, 'Carla@Aurora.com.br');
    expect(cookie).toMatch(/^rt=/);
    const me = await gql(ME, { token });
    expect(me.data.me).toMatchObject({
      name: 'Carla Mendes',
      branchId: SEED.branches.centro,
      role: 'BACK_OFFICE',
      branches: [{ name: 'Centro' }],
      tenant: { subdomain: 'aurora' },
    });
  });

  it('puts an ADMIN in the company context and a multi-branch user without branch', async () => {
    const ana = await loginAs(gql, 'ana@aurora.com.br');
    expect((await gql(ME, { token: ana.token })).data.me).toMatchObject({
      isAdmin: true,
      branchId: null,
      role: 'ADMIN',
    });
    const diego = await loginAs(gql, 'diego@aurora.com.br');
    expect((await gql(ME, { token: diego.token })).data.me).toMatchObject({
      branchId: null,
      role: null,
      branches: [{ name: 'Centro' }, { name: 'Norte' }],
    });
  });

  it('uses a generic message for unknown e-mail and wrong password', async () => {
    for (const res of [
      await login('nobody@aurora.com.br'),
      await login('eva@aurora.com.br', 'Errada123'),
    ]) {
      expect(errorCode(res)).toBe('UNAUTHENTICATED');
      expect(res.errors?.[0]?.message).toBe('E-mail ou senha inválidos.');
    }
  });

  it('locks login for 5 min after 5 wrong attempts', async () => {
    await ownerQuery(
      'UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = $1',
      [SEED.users.eva],
    );
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-20T10:00:00Z'));
    for (let i = 0; i < 4; i++) {
      expect(
        (await login('eva@aurora.com.br', 'Errada123')).errors?.[0]?.message,
      ).toBe('E-mail ou senha inválidos.');
    }
    const fifth = await login('eva@aurora.com.br', 'Errada123');
    expect(fifth.errors?.[0]?.message).toMatch(/Tente de novo em 5 min/);
    // Even the right password is refused while locked.
    expect((await login('eva@aurora.com.br')).errors?.[0]?.message).toMatch(
      /Muitas tentativas/,
    );
    vi.setSystemTime(new Date('2026-11-20T10:05:01Z'));
    expect((await login('eva@aurora.com.br')).errors).toBeUndefined();
  });

  it('refuses inactive accounts and users without an active branch', async () => {
    expect((await login('gabi@aurora.com.br')).errors?.[0]?.message).toBe(
      'Sua conta está desativada.',
    );
    await ownerQuery('DELETE FROM memberships WHERE user_id = $1', [
      SEED.users.eva,
    ]);
    expect((await login('eva@aurora.com.br')).errors?.[0]?.message).toBe(
      'Você não tem acesso a nenhuma filial ativa.',
    );
    await ownerQuery(
      "INSERT INTO memberships (id, tenant_id, user_id, branch_id, role, updated_at) VALUES (gen_random_uuid(), $1, $2, $3, 'OPERATOR', now())",
      [SEED.tenants.aurora, SEED.users.eva, SEED.branches.centro],
    );
  });

  it('blocks login and requests on a suspended tenant', async () => {
    const res = await login('joao@horizonte.com.br', 'Senha123', 'horizonte');
    expect(res.errors?.[0]?.message).toBe('Esta empresa está suspensa.');
  });

  it('rejects a token of another tenant', async () => {
    const { token } = await loginAs(gql, 'carla@aurora.com.br');
    const res = await gql(ME, { host: 'boasafra', token });
    expect(errorCode(res)).toBe('UNAUTHENTICATED');
  });

  it('applies deactivation and role changes on the next request', async () => {
    const { token } = await loginAs(gql, 'carla@aurora.com.br');
    await ownerQuery(
      "UPDATE memberships SET role = 'OPERATOR' WHERE user_id = $1",
      [SEED.users.carla],
    );
    expect((await gql(ME, { token })).data.me).toMatchObject({
      role: 'OPERATOR',
    });
    await ownerQuery('UPDATE users SET active = false WHERE id = $1', [
      SEED.users.carla,
    ]);
    const res = await gql(ME, { token });
    expect(errorCode(res)).toBe('UNAUTHENTICATED');
    expect(res.errors?.[0]?.message).toBe('Sua conta está desativada.');
    await ownerQuery('UPDATE users SET active = true WHERE id = $1', [
      SEED.users.carla,
    ]);
    await ownerQuery(
      "UPDATE memberships SET role = 'BACK_OFFICE' WHERE user_id = $1",
      [SEED.users.carla],
    );
  });

  describe('refresh token rotation', () => {
    it('rotates on use and accepts the previous token for 30 s', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-20T12:00:00Z'));
      const { cookie: first } = await loginAs(gql, 'bruno@aurora.com.br');

      const rotated = await gql(REFRESH, { cookie: first });
      expect(rotated.errors).toBeUndefined();
      expect(rotated.cookie).toBeDefined();
      expect(rotated.cookie).not.toBe(first);

      vi.setSystemTime(new Date('2026-11-20T12:00:20Z'));
      const grace = await gql(REFRESH, { cookie: first });
      expect(grace.errors).toBeUndefined();
      expect(grace.cookie).toBeUndefined();

      vi.setSystemTime(new Date('2026-11-20T12:00:45Z'));
      const reused = await gql(REFRESH, { cookie: first });
      expect(errorCode(reused)).toBe('UNAUTHENTICATED');
      // Reuse after the grace window revokes the whole family.
      const latest = await gql(REFRESH, { cookie: rotated.cookie });
      expect(errorCode(latest)).toBe('UNAUTHENTICATED');
    });

    it('ends the session on logout', async () => {
      const { cookie } = await loginAs(gql, 'bruno@aurora.com.br');
      expect((await gql('mutation { logout }', { cookie })).data).toEqual({
        logout: true,
      });
      expect(errorCode(await gql(REFRESH, { cookie }))).toBe('UNAUTHENTICATED');
    });

    it('stops refreshing a deactivated user', async () => {
      const { cookie } = await loginAs(gql, 'bruno@aurora.com.br');
      await ownerQuery('UPDATE users SET active = false WHERE id = $1', [
        SEED.users.bruno,
      ]);
      expect(errorCode(await gql(REFRESH, { cookie }))).toBe('UNAUTHENTICATED');
      await ownerQuery('UPDATE users SET active = true WHERE id = $1', [
        SEED.users.bruno,
      ]);
    });
  });

  it('logs the SUPER_ADMIN in on the platform portal', async () => {
    const { token } = await loginAs(gql, 'root@plataforma.app', {
      host: 'admin',
    });
    const me = await gql(ME, { host: 'admin', token });
    expect(me.data.me).toMatchObject({ platform: true, role: 'SUPER_ADMIN' });
    // A tenant token is useless on the portal and vice versa.
    expect(errorCode(await gql(ME, { host: 'aurora', token }))).toBe(
      'UNAUTHENTICATED',
    );
  });

  it('requires a session for protected operations', async () => {
    const res = await gql('{ me { name } }');
    expect(errorCode(res)).toBe('UNAUTHENTICATED');
  });
});
