# platform/01 · Tenants

- **Depends on:** auth/03
- **Prototype:** `apps/prototype/src/pages/platform.tsx` (`TenantsPage`, `TenantDetailPage`)
- **Rules:** [business-rules.md › Modelo do SaaS](../../business-rules.md#modelo-do-saas), [technical.md › Multi-tenancy](../../technical.md#multi-tenancy)

## Goal

The SUPER_ADMIN manages companies on the `admin.` portal.

## Scope

- **API (platform context, SUPER_ADMIN only):**
  - SUPER_ADMIN login on `admin.` (same session rules as `auth/02`, platform user table).
  - `tenants` list with search and status; `tenant(id)`.
  - `createTenant`: legal name, trade name, CNPJ (validated), subdomain (pattern, reserved list, unique including deleted). Creates the default exit reasons (hook used by `stock/01`).
  - `updateTenant`: names and CNPJ; subdomain is read-only.
  - `suspendTenant` / `reactivateTenant`: suspension blocks login and every request of the tenant, and revokes its refresh tokens.
  - `deleteTenant`: soft delete with confirmation; the subdomain then answers as nonexistent.
- **Web `features/platform`:** list, create dialog, detail (read-only subdomain), suspend/reactivate, delete with typed confirmation.

## Acceptance criteria

- [ ] Integration tests: reserved and duplicated subdomains rejected; suspended tenant blocked; deleted tenant answers as nonexistent.
- [ ] Audit rows written for every action, with the SUPER_ADMIN as actor.
- [ ] E2E: create a tenant and see it in the list.

## Dependencies to confirm

- None.
