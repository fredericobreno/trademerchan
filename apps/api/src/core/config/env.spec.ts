import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('names the missing variables', () => {
    expect(() => validateEnv({})).toThrow(
      'Invalid environment variables: DATABASE_URL, S3_BUCKET, S3_PUBLIC_URL, JWT_SECRET',
    );
  });

  it('applies defaults', () => {
    const env = validateEnv({
      DATABASE_URL: 'postgresql://u:p@localhost/db',
      S3_BUCKET: 'b',
      S3_PUBLIC_URL: 'http://localhost:8333/b',
      JWT_SECRET: 'x'.repeat(32),
    });
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
  });
});
