# audit/01 · Audit screen

- **Depends on:** foundation/05, users/01
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`AuditPage`)
- **Rules:** [business-rules.md › Auditoria](../../business-rules.md#auditoria), [technical.md › Auditoria](../../technical.md#auditoria)

## Goal

The ADMIN consults who did what.

## Scope

- **API (ADMIN, company context):** `auditLog` paginated, filters by date range (`America/Sao_Paulo`), actor, branch, entity type, action.
- **Web `features/audit`:** table with filters; detail dialog with before/after diff.
- Review all features and confirm every mutation writes an audit row; add the missing ones.

## Acceptance criteria

- [ ] Integration test: BRANCH_ADMIN gets `FORBIDDEN`.
- [ ] Integration test listing every mutation of the schema and asserting it writes audit (or ledger) rows.

## Dependencies to confirm

- None.
