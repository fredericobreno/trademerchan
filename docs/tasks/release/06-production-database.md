# release/06 · Production database setup

- **Depends on:** release/03
- **Rules:** [technical.md › Multi-tenancy](../../technical.md#multi-tenancy)

## Goal

Create the production database the same way as locally, with RLS and two roles, without anything that only makes sense in development.

## Scope

- `db:setup` gets a production mode (e.g. `--production` or `NODE_ENV=production`): creates or updates the app role from `DATABASE_URL`, grants `CONNECT`, and does **not** create the `_test` database.
- Works on a managed Postgres where the admin user is not a superuser: the migration role must own the tables and be able to `CREATE ROLE` (or the app role is created once in the provider console; document both paths).
- `release` script in `apps/api`: `prisma migrate deploy` with `MIGRATION_DATABASE_URL`. The deploy runs it before starting the new API (release/11).
- Guard: `db:seed` refuses to run when `NODE_ENV=production`.
- Document in `technical.md` how to run `create-super-admin` on the server.

## Acceptance criteria

- [x] On an empty Postgres 18: `db:setup --production`, then `migrate deploy`, then the API starts with the app role and the RLS isolation test passes against it.
- [x] `db:seed` with `NODE_ENV=production` exits with an error and writes nothing.
