/**
 * Idempotent dev seed (`pnpm db:seed`). Runs with the owner connection, so it
 * sets `tenant_id` explicitly. Each feature adds its own section.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { sections } from './seed-sections.js';

const main = async () => {
  // Dev data (known passwords) must never reach production.
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The seed does not run with NODE_ENV=production');
  }
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error('MIGRATION_DATABASE_URL is missing');
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    if (process.argv.includes('--reset')) {
      // Only the test database may be emptied.
      if (!new URL(url).pathname.endsWith('_test')) {
        throw new Error('--reset is allowed only on the test database');
      }
      const tables = await db.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
      if (tables.length > 0) {
        await db.$executeRawUnsafe(
          `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
        );
      }
    }
    for (const section of sections) await section(db);
    console.log('Seed done');
  } finally {
    await db.$disconnect();
  }
};

await main();
