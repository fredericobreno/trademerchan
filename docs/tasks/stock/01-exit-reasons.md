# stock/01 · Exit reasons

- **Depends on:** platform/01
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`ReasonsPage`)
- **Rules:** [business-rules.md › Estoque › Saída manual](../../business-rules.md#estoque)

## Goal

The ADMIN manages the company's list of manual exit reasons.

## Scope

- **`stock.prisma`:** `ExitReason` (`name`, `active`), one list per tenant.
- Tenant creation (`platform/01`) seeds "Perda", "Quebra" and "Ajuste de inventário".
- **API (ADMIN, company context):** list, create, rename, deactivate, reactivate. Inactive reasons are hidden from new exits but kept in the history.
- **Web `features/stock`:** reasons page.

## Acceptance criteria

- [ ] Integration test: a new tenant has the 3 default reasons.
- [ ] Integration test: an inactive reason cannot be used in a new exit (checked in `stock/03`).

## Dependencies to confirm

- None.
