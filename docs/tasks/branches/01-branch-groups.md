# branches/01 · Branch groups

- **Depends on:** platform/01
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`GroupsPage`)
- **Rules:** [business-rules.md › Modelo do SaaS](../../business-rules.md#modelo-do-saas), [business-rules.md › Cadastros › Desativação](../../business-rules.md#desativação), [business-rules.md › Filiais e grupos](../../business-rules.md#filiais-e-grupos)

## Goal

The ADMIN groups branches for metrics.

## Scope

- **`branches.prisma`:** `BranchGroup` (`code`, `name`, `deletedAt`), under RLS.
- **API (ADMIN, company context):** list, create, update, delete (soft delete). Deleting a group sets `groupId = null` on its branches in the same transaction. The deleted group's code stays taken.
- **Web `features/branches`:** groups page using `CrudPage`.

## Acceptance criteria

- [ ] Integration test: deleting a group leaves its branches without a group; its code cannot be reused.
- [ ] Integration test: BRANCH_ADMIN and below get `FORBIDDEN`.

## Dependencies to confirm

- None.
