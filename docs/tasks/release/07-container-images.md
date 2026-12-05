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
- Image tags: git SHA and `latest` (applied by the deploy pipeline, release/11).
- The web build moved into the proxy image in release/08 (`deploy/proxy/Dockerfile`); there is no separate web image.

## Acceptance criteria

- [x] `docker build` of both images works from a clean clone.
- [x] The API image starts against a local Postgres and answers `/healthz`.
- [x] The API image size is known and accepted: 667 MB on 2026-11-28, above the first 400 MB target (Node 24 slim ~250 MB, Prisma CLI and its tooling ~150 MB, Prisma client runtimes for every database ~70 MB), after removing source maps, type declarations and docs from `node_modules`. Accepted to keep one image for the API and the migrations.
