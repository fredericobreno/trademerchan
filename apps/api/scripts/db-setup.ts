/**
 * Creates or updates the Postgres app role from DATABASE_URL and grants it
 * CONNECT. Outside production it also creates the test database. Idempotent.
 * Runs with the migration (owner) connection, which must be allowed to
 * CREATE ROLE (superuser locally, CREATEROLE on a managed Postgres).
 *
 * Usage: pnpm --filter api db:setup [--production]
 * Production mode is also on with NODE_ENV=production.
 */
import 'dotenv/config';
import pg from 'pg';

/** The migrations grant table privileges to this role by name. */
const APP_ROLE = 'trademerchan_app';

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}`);
  return value;
};

const production =
  process.argv.includes('--production') ||
  process.env.NODE_ENV === 'production';

const migrationUrl = new URL(required('MIGRATION_DATABASE_URL'));
const appUrl = new URL(required('DATABASE_URL'));
const appRole = decodeURIComponent(appUrl.username);
const appPassword = decodeURIComponent(appUrl.password);
const database = migrationUrl.pathname.slice(1);
const testDatabase = `${database}_test`;

const ident = (value: string) => `"${value.replaceAll('"', '""')}"`;
const literal = (value: string) => `'${value.replaceAll("'", "''")}'`;

const main = async () => {
  if (appRole !== APP_ROLE) {
    throw new Error(
      `DATABASE_URL must use the role ${APP_ROLE}: the migrations grant to it`,
    );
  }
  if (!appPassword) throw new Error('DATABASE_URL has no password');

  const client = new pg.Client({ connectionString: migrationUrl.toString() });
  await client.connect();
  try {
    const role = await client.query(
      'SELECT 1 FROM pg_roles WHERE rolname = $1',
      [appRole],
    );
    // Only LOGIN and PASSWORD: the other attributes keep their safe defaults,
    // and a non-superuser may not even name SUPERUSER or BYPASSRLS.
    const verb = role.rowCount ? 'ALTER' : 'CREATE';
    await client.query(
      `${verb} ROLE ${ident(appRole)} LOGIN PASSWORD ${literal(appPassword)}`,
    );
    console.log(`${verb === 'CREATE' ? 'Created' : 'Updated'} role ${appRole}`);

    // RLS only isolates tenants if the app role cannot bypass it.
    const attrs = await client.query<Record<string, boolean>>(
      `SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb
       FROM pg_roles WHERE rolname = $1`,
      [appRole],
    );
    const unsafe = Object.entries(attrs.rows[0] ?? {})
      .filter(([, on]) => on)
      .map(([name]) => name);
    if (unsafe.length > 0) {
      throw new Error(
        `Role ${appRole} has ${unsafe.join(', ')}; remove them before running the API`,
      );
    }

    const databases = [database];
    if (!production) {
      const db = await client.query(
        'SELECT 1 FROM pg_database WHERE datname = $1',
        [testDatabase],
      );
      if (!db.rowCount) {
        await client.query(`CREATE DATABASE ${ident(testDatabase)}`);
        console.log(`Created database ${testDatabase}`);
      }
      databases.push(testDatabase);
    }
    for (const name of databases) {
      await client.query(
        `GRANT CONNECT ON DATABASE ${ident(name)} TO ${ident(appRole)}`,
      );
    }
  } finally {
    await client.end();
  }
};

await main();
