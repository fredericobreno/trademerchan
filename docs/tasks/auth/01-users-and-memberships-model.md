# auth/01 · Users and memberships model

- **Depends on:** foundation/05
- **Rules:** [business-rules.md › Papéis](../../business-rules.md#papéis), [business-rules.md › Usuários e acesso](../../business-rules.md#usuários-e-acesso), [technical.md › Autenticação e autorização](../../technical.md#autenticação-e-autorização)

## Goal

Create the tables behind authentication and the SUPER_ADMIN bootstrap script.

## Scope

- **`users.prisma`** (under RLS):
  - `User`: `code`, `name`, `email` (unique per tenant, case-insensitive), `cpf`, `passwordHash` (nullable until first access), `active`, `failedLoginCount`, `lockedUntil`, timestamps.
  - `Membership`: `userId`, `branchId`, `role` (`BRANCH_ADMIN`, `BACK_OFFICE`, `OPERATOR`), unique `(userId, branchId)`.
  - ADMIN is a tenant-level role on the user (`tenantRole = ADMIN`), not a membership.
- **`auth.prisma`:**
  - `RefreshToken`: hashed token, user, family id, `replacedAt`, `revokedAt`, `expiresAt`.
  - `PasswordToken`: hashed token, user, purpose (`FIRST_ACCESS`, `RESET`), `expiresAt`, `usedAt`.
- **`platform.prisma`:** `PlatformUser` for the SUPER_ADMIN (outside RLS).
- Script `pnpm --filter api create-super-admin` (asks e-mail and password, refuses if one already exists).
- `effectiveRole(user, branchId)` in the API, matching `effectiveRole` in the prototype store.
- Seed: users of the prototype personas.

## Acceptance criteria

- [ ] Migration applies RLS to `users`, `memberships`, `refresh_tokens`, `password_tokens`.
- [ ] The script creates exactly one SUPER_ADMIN.
- [ ] Unit tests for `effectiveRole` (ADMIN everywhere, membership role per branch, no membership).

## Dependencies to confirm

- `@node-rs/argon2`.
