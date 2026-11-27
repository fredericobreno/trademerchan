import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Migrations run with the owner role (MIGRATION_DATABASE_URL). `prisma
 * generate` needs no database, so the URL is optional: CI and Docker builds
 * generate the client without it, and migrate commands fail if it is missing.
 */
const url = process.env.MIGRATION_DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'prisma/migrations',
  },
  ...(url ? { datasource: { url } } : {}),
});
