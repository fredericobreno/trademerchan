# release/08 · Proxy and production compose

- **Depends on:** release/07
- **Rules:** [technical.md › Autenticação e autorização](../../technical.md#autenticação-e-autorização), [technical.md › Tempo real](../../technical.md#tempo-real)

## Goal

One entry point for every tenant subdomain, with TLS, serving the web and proxying the API on the same origin.

## Scope

- Caddy image with the web `dist/` and a `Caddyfile`:
  - site `*.{$APP_BASE_DOMAIN}` with a wildcard certificate via DNS-01 (Caddy Cloudflare DNS module, token in `CLOUDFLARE_API_TOKEN`);
  - `/graphql` (HTTP and WebSocket), `/manifest.webmanifest`, `/imports`, `/healthz` → API, keeping the `Host` header;
  - everything else → static files, with SPA fallback to `index.html`;
  - `Cache-Control: no-cache` for `index.html`, `sw.js` and `/templates/*`; one year `immutable` for `/assets/*`;
  - headers: HSTS, `X-Content-Type-Options`, `Referrer-Policy`, and a CSP that allows the CloudFront host, the GlitchTip host, `viacep.com.br` and the S3 upload endpoint;
  - rate limit on `/graphql` per IP (login abuse); the per-account lockout stays;
  - request body limit 6 MB (imports are up to 5 MB).
- `deploy/compose.yml`: `proxy` (Caddy) and `api`; Postgres is managed, so it is not in the compose. Volumes for Caddy data (certificates). Restart `unless-stopped`.
- `deploy/.env.example` listing every production variable (release/10).

## Acceptance criteria

- [ ] Locally, with `APP_BASE_DOMAIN=localhost` and Caddy's internal CA: login, an order with real time and a push subscription work through the proxy.
- [ ] A WebSocket stays connected through the proxy for more than 15 min (token renewal reconnects it).
- [ ] Hard refresh after a deploy loads the new `index.html` and the service worker offers the update.

## Dependencies to confirm

- Caddy with the `caddy-dns/cloudflare` module (built with `xcaddy` in the image).
