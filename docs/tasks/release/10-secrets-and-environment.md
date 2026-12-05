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
- GitHub secrets for the deploy: SSH key, VPS host, GHCR token.
- Document in `technical.md` where each secret lives and who can read it; how to rotate `JWT_SECRET` (logs everyone out) and the VAPID pair (devices must subscribe to push again).

## Acceptance criteria

- [ ] The API boots on the VPS with `api.env` (env validation passes).
- [ ] `git grep` finds no production secret in the repository.
