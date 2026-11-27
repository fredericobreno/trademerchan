# auth/04 · Password flows and account

- **Depends on:** auth/02, foundation/08
- **Prototype:** `apps/prototype/src/pages/auth.tsx` (`ForgotPasswordPage`, `SetPasswordPage`, `AccountPage`, `PasswordRules`)
- **Rules:** [business-rules.md › Usuários e acesso › Login e senha](../../business-rules.md#usuários-e-acesso), [technical.md › Autenticação e autorização](../../technical.md#autenticação-e-autorização)

## Goal

Users set their first password, recover it by e-mail and change it while logged in.

## Scope

- **API:**
  - `requestPasswordReset(email)`: always answers success (no account enumeration); sends the reset e-mail (1 h) if the account exists and is active.
  - `issueFirstAccess(userId)` (internal service used by `users/01`, `platform/02` and `imports/02`): 72 h link.
  - `setPassword(token, password)`: single use; issuing a new token invalidates previous ones of the same user; validates the password policy; revokes refresh tokens.
  - `changePassword(current, new)`.
- **Web:** forgot password, set password (live password rules), account page (name and e-mail read-only, change password).

## Acceptance criteria

- [ ] Integration tests: expired, used and superseded tokens are rejected; reset e-mail lands in Mailpit.
- [ ] E2E: forgot password → open link from Mailpit → set password → log in.

## Dependencies to confirm

- None.
