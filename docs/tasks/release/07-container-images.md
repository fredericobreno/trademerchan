# release/07 · Container images

- **Depends on:** release/05, release/06

## Goal

Build the API and the web as versioned images, the same in CI and on the server.

## Scope

- `apps/api/Dockerfile`, multi-stage:
  - build: `pnpm install --frozen-lockfile`, `pnpm --filter shared build`, `prisma generate`, `nest build`, then `pnpm deploy --prod` of the API;
  - runtime: Node 24 slim, non-root user, `NODE_ENV=production`, `CMD node dist/main.js`, `HEALTHCHECK` on `/healthz`;
  - includes `prisma/` and the Prisma CLI so the same image runs `migrate deploy` and the scripts (`db:setup`, `create-super-admin`, `vapid-keys`).
- Web: `pnpm --filter web build` with `VITE_SENTRY_DSN` and `VITE_APP_RELEASE` as build args; the `dist/` goes into the proxy image (release/08).
- `.dockerignore` (node_modules, dist, .env, test results).
- Image tags: git SHA and `latest`.

## Acceptance criteria

- [ ] `docker build` of both images works from a clean clone.
- [ ] The API image starts against a local Postgres and answers `/healthz`.
- [ ] The API image is under 400 MB.
