# Deploy

How production is updated, rolled back and operated. The decisions behind it are in [technical.md › Produção](technical.md#produção); the setup steps are the [release tasks](tasks/README.md#execution-order).

## Overview

- The VPS runs `deploy/compose.yml` from `~/trademerchan` (user `deploy`): `proxy` (Caddy with the web build) and `api`. Postgres is managed by the provider.
- Images live in GHCR, tagged with the full commit SHA (and `latest`):
  - `ghcr.io/fredericobreno/trademerchan-api`
  - `ghcr.io/fredericobreno/trademerchan-proxy`
- `~/trademerchan` on the VPS holds:
  - `compose.yml` and `rds-ca.pem` (the RDS root CAs, for the API's TLS check of the database), copied by every deploy;
  - `api.env` and `proxy.env` (mode 600; models: `deploy/*.env.example`). Where each secret comes from and how to rotate it: [technical.md › Segredos](technical.md#produção). Edit them as `deploy` over SSH, then `docker compose up -d` to apply;
  - `.env`, written by every deploy: `IMAGE_TAG`, `API_IMAGE`, `PROXY_IMAGE` of the running version.

## Deploy

1. Push to `main`. CI runs.
2. When CI passes, the `Deploy` workflow waits for an approval in the `production` environment (GitHub › Actions › the run › Review deployments).
3. After the approval, the workflow:
   1. builds and pushes both images for the commit (the web gets `VITE_SENTRY_DSN` and `VITE_APP_RELEASE=<sha>`);
   2. copies `deploy/compose.yml` and `deploy/rds-ca.pem` to the VPS;
   3. pulls the images (the VPS logs in to GHCR with the job's token and logs out after the pull);
   4. with the new API image, runs `db-setup --production` (creates the API role on the first deploy, then keeps its password in step with `api.env`) and `prisma migrate deploy`;
   5. only if both pass, starts the new version (`docker compose up -d --wait`);
   6. waits up to 3 min for `https://admin.<domain>/healthz` (the first deploy also waits for the wildcard certificate).

A failing migration stops the job at step 4: the old containers keep running and `.env` still points at the old version.

### Migration rule

The old API runs against the new schema for a few seconds, and a rollback runs the old API against it for good. So a migration must be backward compatible: add tables and columns (nullable or with a default), never drop or rename in the same release. Drop in a later release, once no running version uses it.

## Rollback

GitHub › Actions › Deploy › Run workflow, with the full SHA of the previous good commit (see the `.env` on the VPS or the list of deploy runs). It reuses the images already pushed for that SHA. `migrate deploy` with the old image finds nothing to apply; the newer migrations stay in the database, which is why they must be backward compatible.

## Manual commands on the VPS

Run from `~/trademerchan` as `deploy`:

```bash
docker compose ps
```
```bash
docker compose logs -f --tail=200 api
```
```bash
docker compose restart api
```

- SUPER_ADMIN (once): `docker compose run --rm api node dist/scripts/create-super-admin.js --name "<name>" --email <e-mail>`. The password is asked on the terminal.
- Database role of the API: every deploy runs `db-setup --production`. To apply a new password in `api.env` without a deploy: `docker compose run --rm --no-deps api node scripts/db-setup.ts --production`, then `docker compose up -d api`.
- New VAPID pair (rotation): `docker compose run --rm --no-deps api node scripts/vapid-keys.ts`.
