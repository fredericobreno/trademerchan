# release/01 · Error tracking

- **Depends on:** all feature tasks
- **Rules:** [technical.md › Produção](../../technical.md#produção)

## Goal

Send API and web errors to GlitchTip.

## Scope

- Sentry-compatible SDK in the API (unhandled and 5xx-mapped errors) and in the web (with release and tenant tag, no personal data).
- DSN from env; disabled when empty (local dev).
- The GlitchTip instance and hosting are still open decisions; this task only wires the SDK.

## Acceptance criteria

- [ ] A forced error in API and web shows up in a GlitchTip project (or a local Sentry-compatible endpoint).

## Dependencies to confirm

- `@sentry/nestjs`, `@sentry/react`.
