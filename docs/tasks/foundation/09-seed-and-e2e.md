# foundation/09 · Seed and E2E setup

- **Depends on:** foundation/04, foundation/06
- **Prototype:** `apps/prototype/src/mock/seed.ts`

## Goal

Have repeatable data for development and for automated tests.

## Scope

- `apps/api/prisma/seed.ts`: idempotent dev seed based on the prototype data (tenants Aurora, Boa Safra, Horizonte; same branches, users, products, orders). Each feature task extends it with its own entities.
- Test database `trademerchan_test`: API integration tests reset it (migrate + truncate) before each file.
- Playwright in `apps/web/e2e`:
  - Starts API + web against the test database.
  - Helpers: log in as a persona, select branch, use the tenant subdomain.
  - Runs on Chromium desktop and a mobile viewport.
- Root scripts: `pnpm db:seed`, `pnpm test:e2e`.

## Acceptance criteria

- [ ] `pnpm db:seed` twice in a row leaves the same data.
- [ ] A smoke E2E test opens `aurora.localhost` and sees the shell.

## Dependencies to confirm

- `@playwright/test`.
