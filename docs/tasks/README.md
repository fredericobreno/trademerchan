# Implementation tasks

Tasks to build the app described in [business-rules.md](../business-rules.md) and [technical.md](../technical.md). The UI was validated in the prototype (`apps/prototype`).

## How the tasks are organized

- One folder per feature, with the same names used in the code (see "Estrutura de pastas" in [technical.md](../technical.md#estrutura-de-pastas)).
- `foundation/` holds the setup and cross-cutting infrastructure every feature needs. `release/` holds the final tasks.
- Inside a folder, files are numbered in the order they must be done. A task is referenced as `<folder>/<number>`, for example `orders/02`.
- Each task is a vertical slice: database, API, web and tests for that slice.
- Each task lists the screens of the prototype it implements. The prototype is the UI reference, not code to copy as is: it has no API, no route guards and keeps state in memory.

## Definition of done (every task)

- Business rules linked in the task are enforced by the API, not only by the web.
- Every mutation writes to `audit_log` (or to the stock ledger, for stock movements).
- Unit tests for services with rules; API integration tests for resolvers and permissions (including "role below cannot do it" and tenant isolation); a Playwright test for the main flow when the task has UI.
- `pnpm lint`, typecheck, `pnpm test` and `pnpm build` pass.
- Screens work on desktop and mobile widths.
- The dev seed is extended with the data the feature needs.
- If a decision changes during the task, update `docs/business-rules.md` or `docs/technical.md` in the same change.
- New dependencies: each task lists the ones it expects. Confirm with the user before adding any of them.

## Execution order

Tasks in the same step can be done in parallel.

| Step | Tasks                                                                                                                                                                                                               | Depends on                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 1    | [foundation/01](foundation/01-workspace-and-shared-package.md)                                                                                                                                                      | —                                      |
| 2    | [foundation/02](foundation/02-api-core.md), [foundation/06](foundation/06-web-bootstrap.md)                                                                                                                         | foundation/01                          |
| 3    | [foundation/03](foundation/03-graphql-codegen.md)                                                                                                                                                                   | foundation/02                          |
| 4    | [foundation/04](foundation/04-database-tenancy-rls.md)                                                                                                                                                              | foundation/03                          |
| 5    | [foundation/05](foundation/05-crud-conventions-and-audit-log.md), [foundation/07](foundation/07-file-uploads.md), [foundation/08](foundation/08-email.md), [foundation/09](foundation/09-seed-and-e2e.md)           | foundation/04, foundation/06           |
| 6    | [auth/01](auth/01-users-and-memberships-model.md)                                                                                                                                                                   | foundation/05                          |
| 7    | [auth/02](auth/02-login-and-session.md)                                                                                                                                                                             | auth/01                                |
| 8    | [auth/03](auth/03-branch-context.md), [auth/04](auth/04-password-flows.md)                                                                                                                                          | auth/02, foundation/08                 |
| 9    | [platform/01](platform/01-tenants.md)                                                                                                                                                                               | auth/03                                |
| 10   | [platform/02](platform/02-tenant-admins-and-access.md), [branding/01](branding/01-white-label.md), [branches/01](branches/01-branch-groups.md)                                                                      | platform/01, foundation/07             |
| 11   | [branches/02](branches/02-branches.md)                                                                                                                                                                              | branches/01                            |
| 12   | [users/01](users/01-user-management.md), [notifications/01](notifications/01-notification-center.md), [catalog/01](catalog/01-brands.md), [clients/01](clients/01-clients.md), [stock/01](stock/01-exit-reasons.md) | branches/02, auth/04                   |
| 13   | [catalog/02](catalog/02-products.md)                                                                                                                                                                                | catalog/01                             |
| 14   | [stock/02](stock/02-balances-and-ledger.md)                                                                                                                                                                         | catalog/02, notifications/01           |
| 15   | [stock/03](stock/03-entries-exits-location-minimum.md), [stock/04](stock/04-transfers.md)                                                                                                                           | stock/01, stock/02                     |
| 16   | [orders/01](orders/01-create-edit-cancel.md)                                                                                                                                                                        | stock/02, clients/01                   |
| 17   | [orders/02](orders/02-approval-and-status-flow.md)                                                                                                                                                                  | orders/01                              |
| 18   | [orders/03](orders/03-pick-list-and-client-history.md), [sync/01](sync/01-pwa-shell.md)                                                                                                                             | orders/02, branding/01                 |
| 19   | [notifications/02](notifications/02-web-push.md), [notifications/03](notifications/03-realtime.md), [sync/02](sync/02-sync-down.md)                                                                                 | sync/01, orders/02                     |
| 20   | [sync/03](sync/03-outbox-sync-up.md)                                                                                                                                                                                | sync/02                                |
| 21   | [imports/01](imports/01-template.md), [audit/01](audit/01-audit-screen.md)                                                                                                                                          | stock/02, users/01, clients/01         |
| 22   | [imports/02](imports/02-import.md)                                                                                                                                                                                  | imports/01                             |
| 23   | [release/01](release/01-error-tracking.md), [release/02](release/02-remove-prototype.md)                                                                                                                            | all of the above                       |
| 24   | [release/03](release/03-merge-feature-branches.md)                                                                                                                                                                  | review of every branch                 |
| 25   | [release/04](release/04-ci.md), [release/05](release/05-health-endpoint.md), [release/06](release/06-production-database.md), [release/09](release/09-provision-infrastructure.md)                                  | release/03 (release/09: domain chosen) |
| 26   | [release/07](release/07-container-images.md), [release/10](release/10-secrets-and-environment.md)                                                                                                                   | release/05, release/06, release/09     |
| 27   | [release/08](release/08-proxy-and-compose.md)                                                                                                                                                                       | release/07                             |
| 28   | [release/11](release/11-deploy-pipeline.md)                                                                                                                                                                         | release/04, release/08, release/10     |
| 29   | [release/12](release/12-backups-and-monitoring.md)                                                                                                                                                                  | release/11                             |
| 30   | [release/13](release/13-go-live.md)                                                                                                                                                                                 | release/12                             |

## Task index

- **foundation**
  - [01 · Workspace and shared package](foundation/01-workspace-and-shared-package.md)
  - [02 · API core](foundation/02-api-core.md)
  - [03 · GraphQL contract and codegen](foundation/03-graphql-codegen.md)
  - [04 · Database, multi-tenancy and RLS](foundation/04-database-tenancy-rls.md)
  - [05 · CRUD conventions and audit log](foundation/05-crud-conventions-and-audit-log.md)
  - [06 · Web bootstrap](foundation/06-web-bootstrap.md)
  - [07 · File uploads](foundation/07-file-uploads.md)
  - [08 · E-mail](foundation/08-email.md)
  - [09 · Seed and E2E setup](foundation/09-seed-and-e2e.md)
- **auth**
  - [01 · Users and memberships model](auth/01-users-and-memberships-model.md)
  - [02 · Login and session](auth/02-login-and-session.md)
  - [03 · Branch context](auth/03-branch-context.md)
  - [04 · Password flows and account](auth/04-password-flows.md)
- **platform**
  - [01 · Tenants](platform/01-tenants.md)
  - [02 · Tenant ADMINs and access to a tenant](platform/02-tenant-admins-and-access.md)
- **branding**
  - [01 · White-label](branding/01-white-label.md)
- **branches**
  - [01 · Branch groups](branches/01-branch-groups.md)
  - [02 · Branches](branches/02-branches.md)
- **users**
  - [01 · User management](users/01-user-management.md)
- **catalog**
  - [01 · Brands](catalog/01-brands.md)
  - [02 · Products](catalog/02-products.md)
- **clients**
  - [01 · Clients](clients/01-clients.md)
- **stock**
  - [01 · Exit reasons](stock/01-exit-reasons.md)
  - [02 · Balances and ledger](stock/02-balances-and-ledger.md)
  - [03 · Entries, exits, location and minimum](stock/03-entries-exits-location-minimum.md)
  - [04 · Transfers](stock/04-transfers.md)
- **orders**
  - [01 · Create, edit and cancel (OPERATOR)](orders/01-create-edit-cancel.md)
  - [02 · Approval and status flow (BACK_OFFICE)](orders/02-approval-and-status-flow.md)
  - [03 · Pick list and client order history](orders/03-pick-list-and-client-history.md)
- **notifications**
  - [01 · Notification center](notifications/01-notification-center.md)
  - [02 · Web push](notifications/02-web-push.md)
  - [03 · Real time](notifications/03-realtime.md)
- **sync**
  - [01 · PWA shell](sync/01-pwa-shell.md)
  - [02 · Sync down](sync/02-sync-down.md)
  - [03 · Outbox and sync up](sync/03-outbox-sync-up.md)
- **imports**
  - [01 · Template](imports/01-template.md)
  - [02 · Import](imports/02-import.md)
- **audit**
  - [01 · Audit screen](audit/01-audit-screen.md)
- **release**
  - [01 · Error tracking](release/01-error-tracking.md)
  - [02 · Remove the prototype](release/02-remove-prototype.md)
  - [03 · Merge the feature branches](release/03-merge-feature-branches.md)
  - [04 · Continuous integration](release/04-ci.md)
  - [05 · Health endpoint](release/05-health-endpoint.md)
  - [06 · Production database setup](release/06-production-database.md)
  - [07 · Container images](release/07-container-images.md)
  - [08 · Proxy and production compose](release/08-proxy-and-compose.md)
  - [09 · Provision the infrastructure](release/09-provision-infrastructure.md)
  - [10 · Secrets and environment](release/10-secrets-and-environment.md)
  - [11 · Deploy pipeline](release/11-deploy-pipeline.md)
  - [12 · Backups and monitoring](release/12-backups-and-monitoring.md)
  - [13 · Go-live](release/13-go-live.md)

## Decisions to confirm before the task that needs them

- **CEP lookup provider** (`branches/02`, `clients/01`): suggestion is ViaCEP, called from the web (no key).
- **Import file upload** (`imports/02`): suggestion is a REST endpoint `POST /imports` (multipart, same auth guard) instead of GraphQL upload, to avoid an extra dependency and the CSRF preflight header.
- **Client order history for the OPERATOR** (`orders/03`): whether an order of another OPERATOR opens read-only from the client history. Suggestion: yes, read-only, without actions.
- **Production domain** (`release/09`): `trademerchanbr.com.br`. S3/CDN, DNS, e-mail and error tracking are decided in [technical.md › Produção](../technical.md#produção).
- **VPS and managed Postgres provider** (`release/09`): AWS `us-east-2` (EC2 + RDS), see [technical.md › Produção](../technical.md#produção).

## Out of scope

- Reports (future) and the suggested order feature: see [business-rules.md](../business-rules.md#relatórios-futuro).
- Everything listed in [business-rules.md › Fora de escopo](../business-rules.md#fora-de-escopo).
