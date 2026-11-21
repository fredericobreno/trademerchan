import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import {
  emptyContext,
  runWithContext,
} from '../src/core/context/request-context.js';
import { PrismaService } from '../src/core/database/prisma.service.js';
import { PasswordService } from '../src/features/auth/password.service.js';
import {
  createApp,
  errorCode,
  gqlClient,
  LOGIN,
  loginAs,
  SEED,
  seedDatabase,
} from './support/app.js';

const MAILPIT = 'http://localhost:8025/api/v1';

const SET = `mutation ($token: String!, $password: String!) {
  setPassword(input: { token: $token, password: $password })
}`;
const STATUS = `query ($token: String!) { passwordToken(token: $token) { status purpose } }`;

/** Token of the latest e-mail sent to `to`, read from Mailpit. */
const tokenFromMail = async (to: string) => {
  for (let i = 0; i < 80; i++) {
    const res = await fetch(
      `${MAILPIT}/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const body = (await res.json()) as { messages: { ID: string }[] };
    const latest = body.messages[0];
    if (latest) {
      const msg = (await (
        await fetch(`${MAILPIT}/message/${latest.ID}`)
      ).json()) as {
        Text: string;
      };
      const match = msg.Text.match(/token=([\w%-]+)/);
      if (match?.[1]) return decodeURIComponent(match[1]);
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No e-mail for ${to}`);
};

describe('password flows (e2e)', () => {
  let app: INestApplication<App>;
  let gql: ReturnType<typeof gqlClient>;
  let passwords: PasswordService;
  let prisma: PrismaService;

  beforeAll(async () => {
    await seedDatabase();
    await fetch(`${MAILPIT}/messages`, { method: 'DELETE' });
    app = await createApp();
    gql = gqlClient(app);
    passwords = app.get(PasswordService);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => vi.useRealTimers());

  const issue = (userId: string, purpose: 'RESET' | 'FIRST_ACCESS') =>
    runWithContext({ ...emptyContext(), tenantId: SEED.tenants.aurora }, () =>
      prisma.transaction(() => passwords.issue(userId, purpose)),
    );

  it('sends the reset e-mail and sets a new password once', async () => {
    const res = await gql(
      'mutation { requestPasswordReset(email: "EVA@aurora.com.br") }',
    );
    expect(res.data).toEqual({ requestPasswordReset: true });
    const token = await tokenFromMail('eva@aurora.com.br');
    expect((await gql(STATUS, { variables: { token } })).data).toEqual({
      passwordToken: { status: 'VALID', purpose: 'RESET' },
    });

    const set = await gql(SET, {
      variables: { token, password: 'NovaSenha1' },
    });
    expect(set.data).toEqual({ setPassword: true });
    expect(
      (
        await gql(LOGIN, {
          variables: { email: 'eva@aurora.com.br', password: 'NovaSenha1' },
        })
      ).errors,
    ).toBeUndefined();

    const again = await gql(SET, {
      variables: { token, password: 'OutraSenha1' },
    });
    expect(errorCode(again)).toBe('BUSINESS_RULE');
    expect((await gql(STATUS, { variables: { token } })).data).toMatchObject({
      passwordToken: { status: 'USED' },
    });
  });

  it('answers success for unknown e-mails', async () => {
    const res = await gql(
      'mutation { requestPasswordReset(email: "ghost@aurora.com.br") }',
    );
    expect(res.data).toEqual({ requestPasswordReset: true });
  });

  it('invalidates the previous link when a new one is issued', async () => {
    const first = await issue(SEED.users.bruno, 'RESET');
    const second = await issue(SEED.users.bruno, 'RESET');
    expect(
      errorCode(
        await gql(SET, { variables: { token: first, password: 'NovaSenha1' } }),
      ),
    ).toBe('BUSINESS_RULE');
    expect(
      (await gql(SET, { variables: { token: second, password: 'NovaSenha1' } }))
        .errors,
    ).toBeUndefined();
  });

  it('expires reset links after 1 h and first access links after 72 h', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-20T08:00:00Z'));
    const reset = await issue(SEED.users.carla, 'RESET');
    vi.setSystemTime(new Date('2026-11-20T09:00:01Z'));
    expect(
      (await gql(STATUS, { variables: { token: reset } })).data,
    ).toMatchObject({
      passwordToken: { status: 'EXPIRED' },
    });

    vi.setSystemTime(new Date('2026-11-20T08:00:00Z'));
    const first = await issue(SEED.users.carla, 'FIRST_ACCESS');
    vi.setSystemTime(new Date('2026-11-23T07:59:00Z'));
    expect(
      (await gql(STATUS, { variables: { token: first } })).data,
    ).toMatchObject({
      passwordToken: { status: 'VALID', purpose: 'FIRST_ACCESS' },
    });
    vi.setSystemTime(new Date('2026-11-23T08:00:01Z'));
    expect(
      errorCode(
        await gql(SET, { variables: { token: first, password: 'NovaSenha1' } }),
      ),
    ).toBe('BUSINESS_RULE');
  });

  it('rejects weak passwords', async () => {
    const token = await issue(SEED.users.diego, 'RESET');
    const res = await gql(SET, { variables: { token, password: 'fraca' } });
    expect(errorCode(res)).toBe('VALIDATION_FAILED');
  });

  it('changes the own password with the current one', async () => {
    const { token } = await loginAs(gql, 'hugo@aurora.com.br');
    const CHANGE = `mutation ($c: String!, $n: String!) {
      changePassword(input: { currentPassword: $c, newPassword: $n })
    }`;
    const wrong = await gql(CHANGE, {
      token,
      variables: { c: 'Errada123', n: 'NovaSenha1' },
    });
    expect(errorCode(wrong)).toBe('VALIDATION_FAILED');
    const ok = await gql(CHANGE, {
      token,
      variables: { c: 'Senha123', n: 'NovaSenha1' },
    });
    expect(ok.data).toEqual({ changePassword: true });
    await loginAs(gql, 'hugo@aurora.com.br', { password: 'NovaSenha1' });
  });
});
