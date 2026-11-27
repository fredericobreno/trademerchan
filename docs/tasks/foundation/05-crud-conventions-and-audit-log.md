# foundation/05 · CRUD conventions and audit log

- **Depends on:** foundation/04
- **Prototype:** `apps/prototype/src/components/crud-page.tsx`, `apps/prototype/src/mock/store.tsx` (`nextCode`, `logAudit`)
- **Rules:** [business-rules.md › Cadastros](../../business-rules.md#cadastros), [technical.md › Código (`code`)](../../technical.md#código-code), [technical.md › Auditoria](../../technical.md#auditoria)

## Goal

Define once how every registry (groups, branches, brands, products, clients, users) handles code, deactivation, listing and auditing.

## Scope

- **Code:**
  - `code Int`, unique on `(tenantId, code)` per table, counting inactive rows.
  - `nextCode(entity)` query returns `max(code) + 1`.
  - Unique violation maps to `CONFLICT` with the message "Código já está em uso".
- **Deactivation:** `active Boolean`, `deactivatedAt`, `updatedAt` on every registry (needed by the offline sync). `deletedAt` only where the rules say delete (groups, tenants).
- **Lists:** shared SDL input for search + `active` filter. Cursor pagination (by UUIDv7 `id`) for large lists: orders, ledger, audit, notifications.
- **Audit log (`audit.prisma`):**
  - Table `audit_log` under RLS: actor, actor role, branch, action, entity type, entity id, summary, before/after JSON, created at.
  - `AuditService.record(...)` called inside the request transaction. Never deleted, no update path.
- **Web:** port `CrudPage` (search, active/inactive tabs, form dialog, toggle active) to `apps/web/src/components/` using generated operations instead of the mock store.

## Acceptance criteria

- [ ] A sample entity used in tests proves: next code suggestion, unique conflict, deactivate/reactivate, audit row written in the same transaction.
- [ ] Rollback of the request leaves no audit row.

## Dependencies to confirm

- None.
