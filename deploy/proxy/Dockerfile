# Proxy image: Caddy (with the Cloudflare DNS and rate limit modules) serving
# the web build and proxying the API. Build from the repository root:
#   docker build -f deploy/proxy/Dockerfile -t trademerchan-proxy \
#     --build-arg VITE_SENTRY_DSN=... --build-arg VITE_APP_RELEASE=<git sha> .

FROM node:24.19.0-slim AS web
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

FROM caddy:2.11.9-builder-alpine AS caddy
RUN xcaddy build \
  --with github.com/caddy-dns/cloudflare@v0.2.4 \
  --with github.com/mholt/caddy-ratelimit@v0.1.0

FROM caddy:2.11.9-alpine
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY deploy/proxy/Caddyfile /etc/caddy/Caddyfile
COPY deploy/proxy/tls /etc/caddy/tls
COPY --from=web /repo/apps/web/dist /srv
