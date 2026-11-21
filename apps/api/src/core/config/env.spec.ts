import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('names the missing variables', () => {
    expect(() => validateEnv({})).toThrow(
      'Invalid environment variables: DATABASE_URL',
    );
  });

  it('applies defaults', () => {
    const env = validateEnv({ DATABASE_URL: 'postgresql://u:p@localhost/db' });
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
  });
});
