# users/01 · User management

- **Depends on:** branches/02, auth/04
- **Prototype:** `apps/prototype/src/pages/users.tsx`
- **Rules:** [business-rules.md › Gestão de usuários](../../business-rules.md#gestão-de-usuários), [business-rules.md › Usuários e acesso](../../business-rules.md#usuários-e-acesso), [technical.md › Autenticação e autorização](../../technical.md#autenticação-e-autorização)

## Goal

ADMIN and BRANCH_ADMIN manage users below their role, per branch.

## Scope

- **API:**
  - ADMIN (company context): list all users with their memberships; create; edit account data (name, e-mail, CPF); set the role in any branch (BRANCH_ADMIN, BACK_OFFICE, OPERATOR); remove from a branch; deactivate and reactivate.
  - BRANCH_ADMIN (branch context): list users of the branch; create with BACK_OFFICE or OPERATOR; an e-mail that already exists in the tenant links the existing user to the branch; change the role only in their own branch; remove from their own branch.
  - BRANCH_ADMIN edits account data or deactivates only if the user's role is below BRANCH_ADMIN in every branch.
  - Never manage the same role or above; ADMINs are managed only in `platform/02`.
  - New user → first access e-mail (`auth/04`). Deactivation revokes refresh tokens.
  - User removed from every branch can no longer log in.
- **Web `features/users`:** list with scope (company/branch), create/edit dialog, membership editor (per-branch roles), account fields locked when the rule forbids editing.

## Acceptance criteria

- [ ] Integration tests, one per rule above, including: BRANCH_ADMIN of Centro cannot edit Fábio's account (BRANCH_ADMIN in Norte) but can change his role in Centro.
- [ ] Integration test: role change takes effect on the user's next request.
- [ ] E2E: BRANCH_ADMIN creates an OPERATOR, who receives the first access e-mail.

## Dependencies to confirm

- None.
