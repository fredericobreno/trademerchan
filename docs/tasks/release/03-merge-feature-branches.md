# release/03 · Merge the feature branches

- **Depends on:** review of every feature branch
- **Rules:** [README › Execution order](../README.md#execution-order)

## Goal

`main` holds the whole app, so CI and deploys build from it.

## Scope

- Merge in stack order, each one only after its review: `feat/foundation`, `feat/auth`, `feat/platform`, `feat/branding`, `feat/branches`, `feat/users`, `feat/notifications`, `feat/catalog`, `feat/clients`, `feat/stock`, `feat/orders`, `feat/sync`, `feat/notifications-delivery`, `feat/imports`, `feat/audit`, `feat/release`.
- Each branch is based on the previous one: merge with fast-forward (or a PR per branch, merged in order). A fix asked in review goes on that branch, and the next ones are rebased on it.
- After the last merge, run every check on `main` (see the [Definition of done](../README.md#definition-of-done-every-task)).

## Acceptance criteria

- [ ] `main` contains all 16 branches.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, the API integration tests and the Playwright suite pass on `main`.
