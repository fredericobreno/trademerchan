# API image. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t trademerchan-api .
# The same image runs the API, `pnpm release`-equivalent migrations
# (`npx prisma migrate deploy`) and the scripts (db-setup, create-super-admin,
# vapid-keys).

FROM node:24.19.0-slim AS build
WORKDIR /repo
RUN corepack enable
# Manifests first, so dependency layers are cached across source changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter "api..."
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter shared build \
  && pnpm --filter api build \
  && pnpm --filter api deploy --prod /out
# Source maps, type declarations and docs are not used at runtime (~165 MB).
RUN find /out/node_modules -type f \
  \( -name '*.map' -o -name '*.d.ts' -o -name '*.d.mts' -o -name '*.d.cts' -o -iname '*.md' \) \
  -delete

FROM node:24.19.0-slim
ENV NODE_ENV=production PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/healthz`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
