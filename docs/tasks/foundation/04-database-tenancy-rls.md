# foundation/04 · Database, multi-tenancy and RLS

- **Depends on:** foundation/03
- **Rules:** [technical.md › Multi-tenancy](../../technical.md#multi-tenancy), [technical.md › Autenticação e autorização](../../technical.md#autenticação-e-autorização)

## Goal

Every request runs in one transaction with `app.tenant_id` set, and Postgres isolates tenants with RLS.

## Scope

- **Postgres roles:** a migration role (owner of the tables) and an app role (not owner, not superuser). `docker-compose.yml` creates both locally (init script). `DATABASE_URL` uses the app role; `MIGRATION_DATABASE_URL` the migration role.
- **`platform.prisma`:** `Tenant` model with the fields from [business-rules.md › Modelo do SaaS](../../business-rules.md#modelo-do-saas) (`legalName`, `tradeName`, `cnpj`, `subdomain` unique, `status`, `deletedAt`) and the branding columns used later by `branding/01`. Not under RLS.
- **RLS pattern:** a documented SQL snippet to add to the migration of every table with `tenant_id`:
  - `ENABLE` + `FORCE ROW LEVEL SECURITY`, policy `tenant_isolation`.
  - `tenant_id` default `current_setting('app.tenant_id')::uuid`.
- **Request transaction:**
  - Request context (AsyncLocalStorage) holding `tenantId`, `userId`, `branchId`, the transaction client and an after-commit queue.
  - A Prisma `$extends` extension that opens one interactive transaction per request and runs `set_config('app.tenant_id', $1, true)` before any query.
  - `onAfterCommit(fn)`: callbacks run only after a successful commit (push, e-mails). Errors in them are logged, never thrown.
  - Platform queries (SUPER_ADMIN on `admin.`) run without `app.tenant_id` and only touch tables outside RLS.
- **Subdomain resolution:** middleware reads the tenant from the `Host` subdomain (`*.localhost` in dev). Unknown, deleted or suspended tenant → error before any resolver. `admin` is the platform portal.

## Acceptance criteria

- [ ] Integration test: with two tenants, a query in tenant A never returns rows of tenant B, including `$queryRaw`.
- [ ] Integration test: an insert without `tenantId` gets the current tenant.
- [ ] Integration test: the app role cannot disable RLS or read without `app.tenant_id` set.
- [ ] After-commit callbacks do not run when the transaction rolls back.

## Dependencies to confirm

- `nestjs-cls` (optional; plain `AsyncLocalStorage` also works).
