# Technical decisions

Business rules live in [business-rules.md](business-rules.md).

## Decided

### Stack

- **Monorepo:** Turborepo + pnpm workspaces, Node >= 24.
- **Lint/format:** Biome.
- **API:** NestJS (`apps/api`) with GraphQL, schema-first. Vitest for tests.
- **Validation:** Zod.
- **GraphQL contract:**
  - `.graphql` SDL files are the single source of truth.
  - NestJS loads the SDL to build the GraphQL schema at runtime.
  - GraphQL Code Generator reads the SDL and generates, into the shared package: TypeScript types for resolvers (API), typed operations for the web, and Zod schemas for inputs.
  - The API validates inputs with the generated Zod schemas.
  - Rules the SDL cannot express (e.g. CNPJ format) are hand-written Zod refinements in the shared package.
- **Shared code:** shared package in the monorepo for types/schemas used by API and web.
- **Database:** PostgreSQL, Prisma ORM with `@prisma/adapter-pg`. Local via `docker-compose.yml`.
- **IDs:** UUID for every entity that needs an id.
- **Web:** React + Vite (`apps/web`), shadcn/ui + Tailwind, TanStack Query.

### Client apps

- One responsive web app, installable as a PWA. Every layout must work on web and mobile.
- OPERATOR uses it mainly on mobile. SUPER_ADMIN, ADMIN, BRANCH_ADMIN and BACK_OFFICE use it mainly on web.
- BACK_OFFICE receives notifications on web only. No mobile requirement.

### White-label

- Each tenant customizes logo, colors and app name.
- One shared app with runtime theming.
- One subdomain per tenant.

### Multi-tenancy

- Shared tables with a `tenantId` column.
- Tenant resolution:
  - Before login, the subdomain identifies the tenant (login page theming and login itself).
  - After login, `tenantId` is a JWT claim and is the source of truth for every request.
  - The API rejects requests whose subdomain does not match the token's `tenantId`.

### Authentication and authorization

- E-mail + password.
- In-house auth: NestJS + JWT.
- Access token: 15 min. Refresh token: 7 days, rotated on every use.
- JWT payload: `{ sub, tenantId, branchId, role }`.
- Switching branch calls the API, which issues a new token for the selected branch.
- RBAC with role inheritance per branch, via custom NestJS guards.

### Audit

- Every user's actions are audited, including SUPER_ADMIN.
- Stock movements are audited by the stock ledger.
- Every other action (registrations, approvals, role changes, order status changes) goes to a separate `audit_log` table.

### Offline sync

- **Local store:** IndexedDB via Dexie.js.
- **App shell:** a service worker caches HTML, JS and CSS so the app opens offline.
- **Sync down:**
  - On branch selection, download all data of the branch: products, brands, clients, available stock.
  - Afterwards, download only what changed since the last sync (`updatedAt > lastSyncedAt`).
  - Deletions use soft delete (`deletedAt`) so devices learn about them.
- **Sync up:**
  - Create, edit and cancel order actions go to a local outbox queue, keyed by the client-generated order UUID.
  - When online, the queue is sent in order. The server accepts or rejects each action.
  - Order creation is idempotent: the client-generated UUID is the idempotency key.
  - Sync runs when the app opens and on the `online` event (iOS has no background sync).
- **Session:** the app works offline while the refresh token is valid. If it expires, the OPERATOR logs in again; pending outbox actions stay on the device and sync after login.
- **Conflict:** if the OPERATOR edits an order offline and the order was approved in the meantime, the edit is discarded and the OPERATOR is notified that the order had already been approved.
- **Eviction:** call `navigator.storage.persist()` and encourage installing the PWA to reduce the risk of the browser evicting offline data.

### Stock

- Stock movement ledger + balance table, updated in the same transaction.
- Overselling prevention:
  - Conditional atomic `UPDATE` on the balance table:
    ```sql
    UPDATE stock_balances
    SET reserved = reserved + $qty
    WHERE branch_id = $b AND product_id = $p AND on_hand - reserved >= $qty
    ```
    0 affected rows means not enough stock.
  - `CHECK (reserved <= on_hand)` constraint as a safety net.
  - All items of an order are reserved in one transaction, ordered by product id to avoid deadlocks.
  - Prisma cannot express this condition in `updateMany`, so this query uses `$executeRaw`.

### Notifications

- Web Push (VAPID), sent by the API with the `web-push` library. No third-party vendor.
- Minimum-stock alerts are sent by push.
- On iOS, web push only works when the PWA is installed on the home screen (iOS 16.4+).

### Files

- Brand/product images stored in S3.
- Upload goes directly to S3 via presigned URLs, not through GraphQL.
- Formats: jpg, jpeg, png. Max dimensions: 1680x1050. Max file size: 4 MB.

### Reports (future)

- Reports run on the main database.

### Local development

- For now, the project runs only locally.
- Postgres and SeaweedFS run in Docker, via `docker-compose.yml` (`pnpm db:up`).
- API and web run on the host with `pnpm dev`.
- Tenant subdomains use `*.localhost` (e.g. `acme.localhost:5173`), which resolves to the local machine in modern browsers.
- **Local S3:** SeaweedFS (`chrislusf/seaweedfs`), S3 API on `http://localhost:8333`.
  - Chosen over MinIO because the MinIO Community Edition repository was archived in 2026 and stopped publishing official Docker images in 2025.
  - Credentials come from `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` in `apps/api/.env`. Without them, SeaweedFS accepts anonymous requests.
  - The bucket (`S3_BUCKET`) is not created automatically yet.

## Deferred

Production, hosting and environments will be decided when the app is ready for the client. What was discussed so far is kept below as reference.

### Infrastructure (previous decisions)

- **Hosting:**
  - Web: Vercel, as a Vite app (no Next.js). Wildcard domain (`*.<domain>`) for tenant subdomains.
  - API: Render, paid instance in production (free instances sleep when idle).
  - Database: Supabase, Postgres only (no Supabase Auth). Pooled connection at runtime, direct connection for migrations.
  - API and database in the same region.
- **Environments:** dev, staging, production.
- **CI/CD:**
  - Push to `development` deploys to dev.
  - Push to `staging` deploys to staging.
  - Push to `main` deploys to production.
  - Pull requests run lint, typecheck and tests.
- **Error tracking:** GlitchTip, self-hosted.
- No database backup policy for now.

### GlitchTip hosting

- Where to run self-hosted GlitchTip? It needs a web service, a worker, Postgres and Redis.

### Hosting plans

Free plan limits, checked on 2026-11-14. Most figures come from third-party 2026 guides, not official pricing pages; confirm before buying.

- **Vercel Hobby (free):**
  - Personal, non-commercial use only. A SaaS for a paying client is commercial use, so production needs the Pro plan.
  - Monthly caps: 100 GB transfer, 1M function invocations.
  - Wildcard domains (tenant subdomains) require Vercel's nameservers (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`), or delegating `_acme-challenge` to Vercel as a workaround. The wildcard does not cover the apex domain.
- **Render free:**
  - Web services sleep after 15 min without traffic; waking up takes ~30–60 s.
  - 750 instance hours per month, shared by the whole workspace. When they run out, every free service is suspended until the next month.
  - Render advises against free instances in production. Paid instances start at $7/month.
  - Free Postgres is reported to expire after 30 days, so it is not an option for self-hosted GlitchTip.
- **Supabase free:**
  - 2 active projects per organization. 500 MB database per project.
  - Projects pause after ~7 days without activity.
  - No automatic backups.
  - Pro: $25/month per organization, 8 GB database per project, no pausing.

**Recommendation:**

- Production: Vercel Pro, Render paid instance, Supabase Pro.
- Dev and staging: Vercel Hobby is not allowed for commercial work either, so they run as preview/branch deployments in the same Vercel Pro project. Render free instances for the API. Supabase free (2 projects, accepting the inactivity pause).
- GlitchTip: needs a paid always-on host (web, worker, Postgres, Redis); host still to be chosen.
