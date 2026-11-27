# notifications/03 · Real time

- **Depends on:** notifications/01, orders/02
- **Rules:** [technical.md › Tempo real](../../technical.md#tempo-real), [business-rules.md › Consulta de pedidos](../../business-rules.md#consulta-de-pedidos)

## Goal

The BACK_OFFICE order list and the notification center update live.

## Scope

- **API `core/realtime`:** GraphQL subscriptions over `graphql-ws`; in-memory PubSub behind an interface, so it can switch to Postgres `LISTEN/NOTIFY` with more than one instance. Events published after commit.
- Auth in `connectionParams`; the server closes the socket when the access token expires and the client reconnects with a refreshed token. Every event is filtered by tenant, branch and user.
- **Subscriptions:** `orderChanged(branchId)` (BACK_OFFICE and above), `notificationAdded` (current user).
- **Web:** Apollo split link (HTTP + WebSocket), list and bell update via cache; Vite proxy forwards WebSocket.

## Acceptance criteria

- [ ] Integration test: a subscriber of tenant A never receives events of tenant B nor of another branch.
- [ ] E2E: an order created by the OPERATOR appears in the BACK_OFFICE list without reload.
- [ ] Connection survives an access token renewal (test with a short token TTL).

## Dependencies to confirm

- `graphql-ws`.
