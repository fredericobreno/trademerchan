# release/05 · Health endpoint

- **Depends on:** release/03

## Goal

The proxy, the deploy script and uptime monitors check the API with a plain HTTP request.

## Scope

- `GET /healthz` in `core/health`: `200 {"status":"ok"}` when the database answers `SELECT 1`, `503 {"status":"unavailable"}` otherwise. No tenant, no auth, `Cache-Control: no-store`.
- Excluded from the tenancy middleware (works on any host).
- Keeps the `health` GraphQL query.

## Acceptance criteria

- [x] Integration test: 200 with the database up; 503 when the query fails (mocked).
- [x] Answers on `localhost:3000/healthz` and on a tenant subdomain.
