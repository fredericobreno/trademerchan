# auth/03 · Branch context

- **Depends on:** auth/02
- **Prototype:** `apps/prototype/src/pages/auth.tsx` (`SelectBranchPage`), `layout/app-shell.tsx` (`BranchSwitcher`), `layout/nav.ts`
- **Rules:** [business-rules.md › Usuários e acesso › Seleção de filial](../../business-rules.md#usuários-e-acesso), [technical.md › Multi-tenancy](../../technical.md#multi-tenancy)

## Goal

Users work inside one selected branch; ADMIN also works in the company context.

## Scope

- **API:**
  - `me` query: user, tenant, current `branchId`, current role, list of branches the user can enter (ADMIN: all, including inactive; others: active memberships of active branches).
  - `selectBranch(branchId | null)`: checks access, issues a new access token. `null` (company context) only for ADMIN.
- **Web:**
  - After login: one branch → straight in; more than one → select-branch page; ADMIN → company context.
  - Branch switcher in the shell with the "Empresa" option for ADMIN. Switching requires connection.
  - Menu and home page per role and context (`navFor` / `homeFor` of the prototype).

## Acceptance criteria

- [ ] Integration test: a user cannot select a branch without membership, nor an inactive branch (unless ADMIN).
- [ ] E2E: Diego (two branches) picks a branch and switches; Carla (one branch) never sees the switcher; Ana (ADMIN) switches between Empresa and a branch.

## Dependencies to confirm

- None.
