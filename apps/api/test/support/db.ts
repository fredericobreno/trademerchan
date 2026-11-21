import pg from 'pg';

/** Owner connection to the test database: bypasses RLS, for setup only. */
export const ownerQuery = async <
  T extends pg.QueryResultRow = pg.QueryResultRow,
>(
  sql: string,
  params: unknown[] = [],
) => {
  const client = new pg.Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
  });
  await client.connect();
  try {
    return await client.query<T>(sql, params);
  } finally {
    await client.end();
  }
};

/** Empties every table except the migrations table. */
export const resetDatabase = async () => {
  const { rows } = await ownerQuery<{ tablename: string }>(
    `SELECT tablename FROM pg_tables
     WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  if (rows.length === 0) return;
  const tables = rows.map((r) => `"${r.tablename}"`).join(', ');
  await ownerQuery(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
};

export const createTenant = async (subdomain: string, status = 'ACTIVE') => {
  const { rows } = await ownerQuery<{ id: string }>(
    `INSERT INTO tenants (id, legal_name, trade_name, cnpj, subdomain, status, updated_at)
     VALUES (gen_random_uuid(), $1, $1, '11222333000181', $2, $3, now())
     RETURNING id`,
    [`Empresa ${subdomain}`, subdomain, status],
  );
  return rows[0]?.id as string;
};
