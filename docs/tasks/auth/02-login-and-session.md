# auth/02 · Login and session

- **Depends on:** auth/01
- **Prototype:** `apps/prototype/src/pages/auth.tsx` (`LoginPage`)
- **Rules:** [technical.md › Autenticação e autorização](../../technical.md#autenticação-e-autorização), [business-rules.md › Usuários e acesso](../../business-rules.md#usuários-e-acesso)

## Goal

Log in with e-mail and password on the tenant subdomain, keep the session with rotating refresh tokens, and authorize every request with the current state in the database.

## Scope

- **API:**
  - `login(email, password)`: tenant from the subdomain; argon2id verify; 5 wrong attempts lock login for 5 min; user without any active branch (and not ADMIN) cannot log in.
  - JWT access token (15 min) `{ sub, tenantId, branchId, role }`; single-branch users get their `branchId` at login.
  - Refresh token in an `httpOnly`, host-only, `SameSite=Lax` cookie, 7 days, rotated on use, previous one accepted for 30 s. Reuse after the grace window revokes the whole family.
  - `refresh` and `logout` mutations.
  - Rejects tokens whose `tenantId` differs from the subdomain tenant.
  - **Per-request check** inside the RLS transaction: user, branch and tenant active; current role in the branch. Authorization uses this role, not the token's.
  - Guards: `@Authenticated()`, `@MinRole(role)` with inheritance, company-context guard (`branchId = null`, ADMIN only). Apply the auth guard to `createUploadUrl`.
- **Web `features/auth`:**
  - Login page with tenant branding placeholder, lock message, generic "e-mail ou senha inválidos".
  - Token kept in memory; Apollo link refreshes on `UNAUTHENTICATED` once and retries; concurrent refreshes share one request.
  - Route guards by minimum role (closes the prototype gap where any URL opened any screen); unauthorized route shows a 403 page.
  - Logout from the user menu.

## Acceptance criteria

- [ ] Integration tests: lockout after 5 attempts and unlock after 5 min (fake clock); refresh rotation and 30 s grace; family revoked on reuse.
- [ ] Integration test: deactivating the user or changing their role takes effect on the next request with the same access token.
- [ ] Integration test: suspended tenant cannot log in nor operate.
- [ ] E2E: log in, reload the page and stay logged in; log out.

## Dependencies to confirm

- `@nestjs/jwt` (or `jose`), `cookie-parser`.
