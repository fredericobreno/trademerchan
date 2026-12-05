# release/10 · Secrets and environment

- **Depends on:** release/09

## Goal

Every production setting has a value, kept out of the repository.

## Scope

- Generate new production values (never reuse development ones): `JWT_SECRET` (32+ random bytes), VAPID pair (`pnpm --filter api vapid-keys`), app role password.
- API environment (in `~/trademerchan/api.env` on the VPS, mode 600, owned by `deploy`; model `deploy/api.env.example`):
  - `NODE_ENV=production`, `PORT=3000`;
  - `DATABASE_URL` (app role) and `MIGRATION_DATABASE_URL` (owner), both with `sslmode=require`;
  - `APP_BASE_DOMAIN=<domain>`, `APP_URL_TEMPLATE=https://{subdomain}.<domain>`;
  - `S3_REGION`, `S3_BUCKET`, `S3_PUBLIC_URL` (CloudFront); no `S3_ENDPOINT` and no AWS keys (the API uses the IAM role of the VPS);
  - `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=resend`, `SMTP_PASS`, `MAIL_FROM`;
  - `JWT_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`;
  - `SENTRY_DSN`, `APP_RELEASE` (set by the deploy).
- Proxy environment (in `~/trademerchan/proxy.env`, same rules; model `deploy/proxy.env.example`): `APP_BASE_DOMAIN`, `CLOUDFLARE_API_TOKEN`, `ACME_EMAIL`, `CSP_IMG_SRC`, `CSP_CONNECT_SRC`.
- Web build arguments in the GitHub `production` environment: `VITE_SENTRY_DSN`.
- GitHub secrets for the deploy: SSH key, VPS host key, VPS host. No GHCR token: the VPS logs in with the job's `GITHUB_TOKEN`.
- Document in `technical.md` where each secret lives and who can read it; how to rotate `JWT_SECRET` (logs everyone out) and the VAPID pair (devices must subscribe to push again).

## Acceptance criteria

- [ ] The API boots on the VPS with `api.env` (env validation passes).
- [ ] `git grep` finds no production secret in the repository.

## Notes

- 2026-12-05: `production` environment created (required reviewer: the owner; deployment branch `main` only) with secrets `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS` (ed25519 key checked against the VPS), `SSH_HOST` and variables `APP_BASE_DOMAIN`, `VITE_SENTRY_DSN`. The deploy key has `restrict` in `authorized_keys`; its private half exists only in the GitHub secret.
- `api.env` and `proxy.env` are written by a local script: the Cloudflare token is typed by the owner, the rest is generated, and everything goes over SSH without being printed. The saved password of the role `trademerchan` was rejected, so a new random one was set as `dbadmin` (password read from Secrets Manager), written into `api.env` and copied to the owner's password manager. Both checked from the VPS on 2026-12-05: `psql` as `trademerchan` connects; the Cloudflare token verifies as active.
- `SMTP_PASS`: the Resend key `trademerchan-production-smtp`, typed by the owner into a script that first checked the SMTP login from the VPS (no e-mail sent), on 2026-12-05.
- The "API boots" criterion is checked on the first deploy (release/11), which builds the image.
