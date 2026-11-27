# stock/04 · Transfers

- **Depends on:** stock/02
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`TransfersPage`)
- **Rules:** [business-rules.md › Estoque › Transferência entre filiais](../../business-rules.md#estoque)

## Goal

The ADMIN moves stock of company products between branches at once.

## Scope

- **API (ADMIN, company context):**
  - `transferStock(productId, fromBranchId, toBranchId, qty, justification)`: company products only; up to the available quantity at the origin; origin ≠ destination; both branches active.
  - Writes `TRANSFER_OUT` and `TRANSFER_IN` in one transaction, linked by a transfer id; minimum alert checked at the origin.
  - `transfers` list (paginated, filters by branch and product).
- **Web:** transfers page with history and new transfer dialog.

## Acceptance criteria

- [ ] Integration tests: branch product rejected; quantity above available rejected; both ledger rows written or none.
- [ ] E2E: ADMIN transfers from Centro to Norte and both stock pages reflect it.

## Dependencies to confirm

- None.
