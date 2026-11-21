/**
 * Points the API at the test database (`<db>_test`). Loaded by Vitest before
 * any test file, so AppModule reads these values.
 */
import 'dotenv/config';

const toTestDb = (url: string | undefined) => {
  if (!url) throw new Error('Database URLs are missing in apps/api/.env');
  const parsed = new URL(url);
  if (!parsed.pathname.endsWith('_test')) parsed.pathname += '_test';
  return parsed.toString();
};

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = toTestDb(process.env.DATABASE_URL);
process.env.MIGRATION_DATABASE_URL = toTestDb(
  process.env.MIGRATION_DATABASE_URL,
);
process.env.APP_BASE_DOMAIN = 'localhost';
