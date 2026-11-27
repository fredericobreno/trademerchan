# stock/03 · Entries, exits, location and minimum

- **Depends on:** stock/01, stock/02
- **Prototype:** `apps/prototype/src/pages/stock.tsx` (entry, exit, location and minimum dialogs; `StockHistoryPage`; `BelowMinimumPage`)
- **Rules:** [business-rules.md › Estoque](../../business-rules.md#estoque), [technical.md › Estoque](../../technical.md#estoque)

## Goal

BACK_OFFICE moves stock and sets locations; BRANCH_ADMIN sets the minimum; both consult history and products below minimum.

## Scope

- **API (branch context):**
  - `stockEntry(productId, qty, note?)` — BACK_OFFICE.
  - `stockExit(productId, qty, reasonId, justification)` — BACK_OFFICE; only up to the available quantity; reason must be active.
  - `setStockLocation(productId, location)` — BACK_OFFICE (audit log, not ledger).
  - `setStockMinimum(productId, minimum)` — BRANCH_ADMIN; fires the alert comparing available with the old and new minimum.
  - `stockHistory(productId)` — paginated ledger with type, deltas, actor, reason, order link.
  - `productsBelowMinimum` — BACK_OFFICE.
- **Web:** dialogs on the stock page, history page per product, below-minimum page.

## Acceptance criteria

- [ ] Integration tests: exit above available fails; inactive reason fails; OPERATOR cannot move stock; BACK_OFFICE cannot set the minimum.
- [ ] Integration test: raising the minimum above the available quantity fires the alert once.
- [ ] E2E: BACK_OFFICE registers an entry and sees it in the history.

## Dependencies to confirm

- None.
