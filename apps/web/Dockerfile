# Web build. Build from the repository root:
#   docker build -f apps/web/Dockerfile -t trademerchan-web \
#     --build-arg VITE_SENTRY_DSN=... --build-arg VITE_APP_RELEASE=<git sha> .
# The final stage only holds `dist/`; the proxy image (release/08) serves it.

FROM node:24.19.0-slim AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter "web..."
COPY packages/shared packages/shared
COPY apps/web apps/web
# Public values baked into the bundle; empty turns error tracking off.
ARG VITE_SENTRY_DSN=""
ARG VITE_APP_RELEASE=""
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN VITE_APP_RELEASE=$VITE_APP_RELEASE
RUN pnpm --filter shared build && pnpm --filter web build

FROM scratch
COPY --from=build /repo/apps/web/dist /dist
