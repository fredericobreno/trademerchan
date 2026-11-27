# sync/03 · Outbox and sync up

- **Depends on:** sync/02
- **Prototype:** `apps/prototype/src/mock/store.tsx` (`syncOutbox`), `apps/prototype/src/pages/orders.tsx` (offline list), `apps/prototype/src/layout/prototype-panel.tsx` (offline switch behaviour)
- **Rules:** [business-rules.md › Criação e reserva › Pedido criado offline](../../business-rules.md#criação-e-reserva), [business-rules.md › Cancelamento](../../business-rules.md#cancelamento), [technical.md › Sincronização offline](../../technical.md#sincronização-offline)

## Goal

Orders created, edited or cancelled offline are sent in order when the device is back online.

## Scope

- **Web:**
  - Outbox in Dexie, bound to the user: `create`, `update`, `cancel` actions keyed by the client order UUID, sent in order on app open and on `online`.
  - Offline order list shows the pending orders as "Aguardando envio"; "Meus pedidos" needs connection.
  - Logout with pending actions warns how many remain; they stay on the device and sync on the user's next login.
  - Expired session: the OPERATOR logs in again and the outbox resumes.
- **API (offline mode of the order mutations, flag `offline: true` + device `createdAt`):**
  - Create: items without stock at sync stay with `unavailable = true` and no reservation; if no item has stock, the order is cancelled with an automatic justification and the OPERATOR is notified.
  - Inactive client or product at sync: order accepted (approval blocks it).
  - Update or cancel of an order already approved: rejected; the OPERATOR gets a `SYNC_ACTION_REJECTED` notification and the outbox drops the action.
  - Each action answers accepted/rejected so the outbox can move on.

## Acceptance criteria

- [ ] Integration tests for each server rule above, plus idempotent retry of the same create.
- [ ] E2E (mobile, offline emulation): the prototype scenario — create offline, go online, order #N synced with an item marked "Indisponível por falta de estoque".
- [ ] E2E: offline edit of an order approved meanwhile is rejected and notified.

## Dependencies to confirm

- None beyond `dexie`.
