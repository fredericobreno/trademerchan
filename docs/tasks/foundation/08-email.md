# foundation/08 · E-mail

- **Depends on:** foundation/04
- **Rules:** [technical.md › Produção](../../technical.md#produção), [technical.md › Desenvolvimento local](../../technical.md#desenvolvimento-local), [business-rules.md › Modelo do SaaS › White-label](../../business-rules.md#modelo-do-saas)

## Goal

Send transactional e-mails with the tenant branding, through Mailpit locally and Resend in production.

## Scope

- `core/mail`: `MailService.send({ to, template, data, tenant })`.
  - Transport chosen by env: SMTP (Mailpit) locally, Resend in production.
  - Sent only after commit (`onAfterCommit`). Failure is logged and dropped (no retry).
- Base HTML layout with the tenant logo, app name and primary color; plain-text fallback.
- Templates (pt-BR): first access (set password, 72 h), password reset (1 h). More are added by the features that need them.

## Acceptance criteria

- [ ] Integration test: a sent e-mail shows up in Mailpit's API with the tenant name and logo.
- [ ] A transport failure does not fail the request.

## Dependencies to confirm

- `nodemailer` (SMTP) and `resend`, or only `nodemailer` using Resend's SMTP.
