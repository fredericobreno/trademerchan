import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('health (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const gql = (query: string) =>
    request(app.getHttpServer()).post('/graphql').send({ query });

  it('answers the health query', async () => {
    const res = await gql('{ health }').expect(200);
    expect(res.body.data).toEqual({ health: 'ok' });
  });

  it('returns a stable error code for invalid queries', async () => {
    const res = await gql('{ nope }');
    expect(res.body.errors[0].extensions.code).toBe(
      'GRAPHQL_VALIDATION_FAILED',
    );
    expect(res.body.errors[0].extensions.stacktrace).toBeUndefined();
  });

  it('blocks simple GET requests (CSRF prevention)', async () => {
    const res = await request(app.getHttpServer()).get(
      '/graphql?query=%7Bhealth%7D',
    );
    expect(res.status).toBe(400);
  });
});
