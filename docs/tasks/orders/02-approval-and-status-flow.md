# orders/02 · Approval and status flow (BACK_OFFICE)

- **Depends on:** orders/01
- **Prototype:** `apps/prototype/src/pages/orders.tsx` (list with filters, `OrderDetailPage` actions), `apps/prototype/src/mock/store.tsx` (`approveOrder`, `rejectOrder`, `advanceOrder`, `undoStatus`, `cancelOrder`)
- **Rules:** [business-rules.md › Fluxo de status](../../business-rules.md#fluxo-de-status), [business-rules.md › Aprovação e reprovação](../../business-rules.md#aprovação-e-reprovação), [business-rules.md › Cancelamento](../../business-rules.md#cancelamento), [technical.md › Estoque](../../technical.md#estoque)

## Goal

The BACK_OFFICE runs every order through approval, transit and delivery, with partial approval and one-step undo.

## Scope

- **API (BACK_OFFICE and above, branch context):**
  - `orders` list: filters status, client, date (day boundaries in `America/Sao_Paulo`), number, OPERATOR; paginated.
  - `approveOrder(id, items[{ productId, approvedQty }])`:
    - At least 1 item with `approvedQty > 0`; `approvedQty <= qty`.
    - Client active and products active, otherwise `BUSINESS_RULE`.
    - Reserved items: `ORDER_OUT` for the approved quantity, `RELEASE` for the rest.
    - "Unavailable" items: reserve and deduct on the spot if there is stock, otherwise fail with the item.
  - `rejectOrder(id, reason)`: releases every reservation.
  - `advanceOrder(id)`: Em separação → Em trânsito → Entregue.
  - `returnOrder(id, justification)`: Em trânsito → Retornado; `ORDER_RETURN` of the approved quantities.
  - `cancelOrder(id, justification)` for BACK_OFFICE in any non-final status: release if not approved, `ORDER_RETURN` if approved.
  - `undoOrderStatus(id)`: Em trânsito → Em separação; Em separação → Aguardando aprovação with `ORDER_RETURN` + `RESERVE` of the approved quantities (only items with `approvedQty > 0` stay reserved). Final statuses never undo.
  - Every status change: history row, audit row, notification to the OPERATOR.
- **Web:** orders list for BACK_OFFICE (table on desktop, filters), detail with approval panel (per-item quantity, approve/reject), status actions, undo with confirmation, cancel with `ReasonDialog`.

## Acceptance criteria

- [ ] Integration tests for every transition, allowed and forbidden, with the expected ledger rows.
- [ ] Integration test: partial approval releases only the unapproved quantity; undo restores the reservation of the approved quantity.
- [ ] Integration test: approval blocked by inactive client and by inactive product.
- [ ] E2E: Carla approves #1041 partially, advances to delivered; another order is returned and the stock comes back.

## Dependencies to confirm

- None.
