# orders/03 · Pick list and client order history

- **Depends on:** orders/02
- **Prototype:** `apps/prototype/src/pages/orders.tsx` (`PickListPage`), `apps/prototype/src/pages/clients.tsx` (`ClientDetailPage`)
- **Rules:** [business-rules.md › Aprovação e reprovação](../../business-rules.md#aprovação-e-reprovação), [business-rules.md › Consulta de pedidos](../../business-rules.md#consulta-de-pedidos)

## Goal

The BACK_OFFICE prints the pick list; everyone in the branch sees a client's order history.

## Scope

- **API:**
  - `order(id)` exposes, for BACK_OFFICE, each item's stock location.
  - `clientOrders(clientId)` (paginated): every order of the client in the branch, including other OPERATORs' orders (rule: OPERATOR sees the client history).
- **Web:**
  - Pick list page outside the shell, print stylesheet: order number, client, items with approved quantity and location, sorted by location.
  - Client detail page lists the order history.

## Acceptance criteria

- [ ] Print preview fits A4 portrait with no shell elements.
- [ ] Integration test: OPERATOR gets the full client history.
- [ ] Opening another OPERATOR's order follows the decision listed in the [README](../README.md#decisions-to-confirm-before-the-task-that-needs-them), recorded in `business-rules.md`.

## Dependencies to confirm

- None.
