import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { sections } from '../../src/scripts/seed-sections.js';
import { resetDatabase } from './db.js';

export { SEED, SEED_PASSWORD } from '../../src/scripts/seed-ids.js';

/** Empties the test database and loads the dev seed (owner connection). */
export const seedDatabase = async () => {
  await resetDatabase();
  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    }),
  });
  try {
    for (const section of sections) await section(db);
  } finally {
    await db.$disconnect();
  }
};

export const createApp = async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  await app.init();
  return app;
};

export type GqlResponse<T = Record<string, unknown>> = {
  status: number;
  data: T;
  errors?: { message: string; extensions: Record<string, unknown> }[];
  cookie?: string;
  setCookie?: string[];
};

/** GraphQL client bound to a tenant subdomain. */
export const gqlClient =
  (app: INestApplication<App>) =>
  async <T = Record<string, unknown>>(
    query: string,
    {
      host = 'aurora',
      token,
      cookie,
      variables,
    }: {
      host?: string;
      token?: string;
      cookie?: string;
      variables?: Record<string, unknown>;
    } = {},
  ): Promise<GqlResponse<T>> => {
    let req = request(app.getHttpServer())
      .post('/graphql')
      .set('Host', `${host}.localhost`);
    if (token) req = req.set('Authorization', `Bearer ${token}`);
    if (cookie) req = req.set('Cookie', cookie);
    const res = await req.send({ query, variables });
    const setCookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    const rt = setCookie.find(
      (c) => c.startsWith('rt=') && !c.startsWith('rt=;'),
    );
    return {
      status: res.status,
      data: res.body.data,
      errors: res.body.errors,
      cookie: rt?.split(';')[0],
      setCookie,
    };
  };

export const LOGIN = `mutation ($email: String!, $password: String!) {
  login(input: { email: $email, password: $password }) { accessToken }
}`;

/** Logs in and returns the access token and refresh cookie. */
export const loginAs = async (
  gql: ReturnType<typeof gqlClient>,
  email: string,
  { host = 'aurora', password = 'Senha123' } = {},
) => {
  const res = await gql<{ login: { accessToken: string } }>(LOGIN, {
    host,
    variables: { email, password },
  });
  if (res.errors) throw new Error(res.errors[0]?.message);
  return { token: res.data.login.accessToken, cookie: res.cookie as string };
};

export const SELECT_BRANCH = `mutation ($id: UUID) { selectBranch(branchId: $id) { accessToken } }`;

/** Logs in and selects a branch. */
export const sessionIn = async (
  gql: ReturnType<typeof gqlClient>,
  email: string,
  branchId: string | null,
  host = 'aurora',
) => {
  const first = await loginAs(gql, email, { host });
  const res = await gql<{ selectBranch: { accessToken: string } }>(
    SELECT_BRANCH,
    {
      host,
      token: first.token,
      cookie: first.cookie,
      variables: { id: branchId },
    },
  );
  if (res.errors) throw new Error(res.errors[0]?.message);
  return {
    token: res.data.selectBranch.accessToken,
    cookie: res.cookie as string,
  };
};

export const errorCode = (res: GqlResponse) =>
  res.errors?.[0]?.extensions.code as string | undefined;
