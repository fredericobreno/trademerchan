# platform/02 · Tenant ADMINs and access to a tenant

- **Depends on:** platform/01, auth/04
- **Prototype:** `apps/prototype/src/pages/platform.tsx` (ADMINs section of `TenantDetailPage`)
- **Rules:** [business-rules.md › Papéis › Gestão de usuários](../../business-rules.md#gestão-de-usuários), [technical.md › Multi-tenancy](../../technical.md#multi-tenancy)

## Goal

The SUPER_ADMIN manages each tenant's ADMINs and opens a tenant as ADMIN.

## Scope

- **API:**
  - Create ADMIN (name, e-mail, CPF, code) → first access e-mail. Edit, deactivate, reactivate.
  - Only SUPER_ADMIN deactivates an ADMIN. The tenant always keeps at least 1 active ADMIN (rule checked in the same transaction, with a lock to avoid two concurrent deactivations).
  - `openTenant(tenantId)`: returns a URL on the tenant subdomain with a single-use code (short TTL, e.g. 60 s). `exchangeAccessCode(code)` on the tenant subdomain creates the session in company context, acting as ADMIN, with the SUPER_ADMIN recorded as actor in the audit log.
- **Web:** ADMINs table in the tenant detail; "Abrir empresa" button.

## Acceptance criteria

- [ ] Integration test: deactivating the last active ADMIN fails, also when two requests race.
- [ ] Integration test: the access code works once and expires.
- [ ] E2E: SUPER_ADMIN opens Aurora and lands in the company context.

## Dependencies to confirm

- None.
