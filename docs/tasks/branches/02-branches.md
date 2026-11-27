# branches/02 · Branches

- **Depends on:** branches/01
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`BranchesPage`)
- **Rules:** [business-rules.md › Filiais e grupos](../../business-rules.md#filiais-e-grupos), [business-rules.md › Cadastros › Desativação](../../business-rules.md#desativação), [business-rules.md › Usuários e acesso](../../business-rules.md#usuários-e-acesso)

## Goal

The ADMIN manages the company's branches.

## Scope

- **`branches.prisma`:** `Branch` (`code`, `name`, address fields, `cnpj` optional, `groupId` optional, `active`, `lastOrderNumber` default 0).
- **API (ADMIN, company context):** list (with group and status filters), create, update, deactivate, reactivate.
  - Deactivated branch: only ADMIN and SUPER_ADMIN can select it (`auth/03`); refresh tokens of users whose only active branch it was are revoked. Orders and reservations stay as they are.
- **Web:** branches page with CEP lookup filling the address (provider to confirm, see [README](../README.md#decisions-to-confirm-before-the-task-that-needs-them)), optional CNPJ with check digit, group select.
- `lib/cep.ts` in the web, reused by `clients/01`.

## Acceptance criteria

- [ ] Integration tests: invalid CNPJ rejected; deactivated branch blocks its OPERATOR on the next request.
- [ ] E2E: create a branch with CEP lookup and assign a group.

## Dependencies to confirm

- None (CEP lookup uses `fetch`).
