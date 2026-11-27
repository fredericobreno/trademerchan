# sync/02 · Sync down

- **Depends on:** sync/01, orders/01
- **Rules:** [technical.md › Sincronização offline](../../technical.md#sincronização-offline)

## Goal

The OPERATOR has the branch data needed to create orders while offline.

## Scope

- **API:** `branchSnapshot(since?: DateTime)`: products (company + branch), brands, clients and available stock of the selected branch changed after `since` (`updatedAt`), including deactivated rows so the device can hide them. Returns the server time to store as the next `since`.
- Stock balance changes must bump `updatedAt` (or a separate `stockChangedAt`) so availability syncs.
- **Web `features/sync`:**
  - Dexie database per user + tenant + branch.
  - Full download on branch selection, delta afterwards, on app open, on the `online` event and periodically while online.
  - The order form reads from Dexie when offline (online keeps using the API).
  - Images are not cached; offline shows a placeholder.

## Acceptance criteria

- [ ] Integration test: delta returns only changed rows, including deactivations.
- [ ] E2E (offline emulation): after syncing, the OPERATOR opens the order form offline and sees clients, products and available quantities.

## Dependencies to confirm

- `dexie`.
