# release/11 · Deploy pipeline

- **Depends on:** release/04, release/07, release/08, release/10

## Goal

A merge to `main` (with approval) puts the new version in production, with migrations first and a quick rollback.

## Scope

- `.github/workflows/deploy.yml`, triggered after CI passes on `main`, in the `production` environment (manual approval):
  1. build and push both images to GHCR, tagged with the git SHA;
  2. over SSH on the VPS: `docker compose pull`, run the release step (`migrate deploy` with the new API image), then `docker compose up -d`;
  3. wait for `/healthz` through the proxy; fail the job if it does not answer in 60 s.
- `APP_RELEASE` = git SHA (API and web), so GlitchTip groups errors by version.
- Rollback: re-run the deploy for a previous SHA (`workflow_dispatch` with a `sha` input). Migrations must be backward compatible with the previous version (add columns, never drop or rename in the same release); write this rule in `technical.md`.
- Document the deploy and the rollback in `docs/deploy.md`.

## Acceptance criteria

- [ ] A merge to `main` deploys after approval and the app shows the new version.
- [ ] Rollback to the previous SHA works.
- [ ] A failing migration stops the deploy with the old version still running.
