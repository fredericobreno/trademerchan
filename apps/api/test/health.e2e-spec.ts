import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/core/database/prisma.service.js';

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

  describe('GET /healthz', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each([
      'localhost:3000',
      'aurora.localhost',
      'admin.localhost',
      'nope.localhost',
    ])('answers 200 on %s', async (host) => {
      const res = await request(app.getHttpServer())
        .get('/healthz')
        .set('Host', host)
        .expect(200);
      expect(res.body).toEqual({ status: 'ok' });
      expect(res.headers['cache-control']).toBe('no-store');
    });

    it('answers 503 when the database query fails', async () => {
      const prisma = app.get(PrismaService);
      vi.spyOn(prisma.base, '$queryRaw').mockRejectedValueOnce(
        new Error('connection refused'),
      );
      const res = await request(app.getHttpServer())
        .get('/healthz')
        .set('Host', 'localhost:3000')
        .expect(503);
      expect(res.body).toEqual({ status: 'unavailable' });
    });
  });

  it('blocks simple GET requests (CSRF prevention)', async () => {
    const res = await request(app.getHttpServer()).get(
      '/graphql?query=%7Bhealth%7D',
    );
    expect(res.status).toBe(400);
  });
});
