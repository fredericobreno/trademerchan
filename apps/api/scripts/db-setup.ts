/**
 * Creates the Postgres app role and the test database.
 * Idempotent. Runs with the migration (owner) connection.
 *
 * Usage: pnpm --filter api db:setup
 */
import 'dotenv/config';
import pg from 'pg';

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}`);
  return value;
};

const migrationUrl = new URL(required('MIGRATION_DATABASE_URL'));
const appUrl = new URL(required('DATABASE_URL'));
const appRole = decodeURIComponent(appUrl.username);
const appPassword = decodeURIComponent(appUrl.password);
const database = migrationUrl.pathname.slice(1);
const testDatabase = `${database}_test`;

const ident = (value: string) => `"${value.replaceAll('"', '""')}"`;
const literal = (value: string) => `'${value.replaceAll("'", "''")}'`;

const main = async () => {
  const client = new pg.Client({ connectionString: migrationUrl.toString() });
  await client.connect();
  try {
    const role = await client.query(
      'SELECT 1 FROM pg_roles WHERE rolname = $1',
      [appRole],
    );
    const verb = role.rowCount ? 'ALTER' : 'CREATE';
    await client.query(
      `${verb} ROLE ${ident(appRole)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD ${literal(appPassword)}`,
    );
    console.log(`${verb === 'CREATE' ? 'Created' : 'Updated'} role ${appRole}`);

    const db = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [testDatabase],
    );
    if (!db.rowCount) {
      await client.query(`CREATE DATABASE ${ident(testDatabase)}`);
      console.log(`Created database ${testDatabase}`);
    }
    for (const name of [database, testDatabase]) {
      await client.query(
        `GRANT CONNECT ON DATABASE ${ident(name)} TO ${ident(appRole)}`,
      );
    }
  } finally {
    await client.end();
  }
};

await main();
