# stock/02 · Balances and ledger

- **Depends on:** catalog/02, notifications/01
- **Prototype:** `apps/prototype/src/pages/stock.tsx` (`StockPage`), `apps/prototype/src/mock/store.tsx` (`move`, `checkMinimum`, `available`)
- **Rules:** [business-rules.md › Estoque](../../business-rules.md#estoque), [technical.md › Estoque](../../technical.md#estoque)

## Goal

One service owns every change to stock, writes the ledger and fires the minimum alert. Other features never touch the stock tables directly.

## Scope

- **`stock.prisma`:**
  - `StockBalance` (`branchId`, `productId`, `onHand`, `reserved`, `location`, `minimum`), unique `(branchId, productId)`, `CHECK (reserved <= on_hand)`, `CHECK (reserved >= 0)`. Rows created lazily on first movement.
  - `StockLedger` (`type`, `branchId`, `productId`, `onHandDelta`, `reservedDelta`, `onHandAfter`, `reservedAfter`, `orderId`, `reasonId`, `note`, actor, created at). Never updated nor deleted.
- **`StockService`** (exported by `StockModule`), running in the request transaction:
  - `entry`, `manualExit`, `transferOut`/`transferIn`, `reserve`, `release`, `orderOut`, `orderReturn`, `importSet`.
  - Decrements of available stock and reservations use the conditional `UPDATE ... WHERE on_hand - reserved >= $qty` via `$executeRaw`; 0 rows → `BUSINESS_RULE` "Estoque insuficiente".
  - Multi-item operations lock rows ordered by product id.
  - Minimum alert when available crosses below the minimum (before >= min, after < min); notification to BRANCH_ADMIN and BACK_OFFICE of the branch through `NotificationsService` (push after commit).
- **API queries:** `stock(branch)` list (product, brand, on hand, reserved, available, location, minimum, below-minimum flag), filters by brand, search and "below minimum".
- **Web:** stock page (read-only part; the actions come in `stock/03`). OPERATOR sees available quantity only.

## Acceptance criteria

- [ ] Unit/integration tests for every movement type, including the ledger deltas.
- [ ] Concurrency test: two parallel reservations for the last unit → exactly one succeeds.
- [ ] Alert tests: crossing fires once; further movements below minimum do not fire; going back above and crossing again fires again.

## Dependencies to confirm

- None.
