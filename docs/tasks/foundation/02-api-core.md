# foundation/02 · API core

- **Depends on:** foundation/01
- **Rules:** [technical.md › Stack](../../technical.md#stack), [technical.md › Estrutura de pastas](../../technical.md#estrutura-de-pastas)

## Goal

Reorganize `apps/api` into `core/` + `features/` and set up the GraphQL server, still without business features.

## Scope

- Remove the sample `AppController` / `AppService` and their spec.
- Move `src/prisma` to `src/core/database`.
- Switch Prisma to a multi-file schema: `prisma/schema/` with one `.prisma` file per feature (`prisma.config.ts` → `schema: 'prisma/schema'`).
- `core/config`: validate env with Zod at boot (fail fast with the missing variable names). Keep `.env.example` in sync.
- `core/graphql`:
  - `GraphQLModule` with `@nestjs/apollo`, schema-first, loading the SDL files from `packages/shared/src/**/*.graphql`.
  - Scalars: `DateTime` (ISO 8601, `timestamptz`), `UUID`.
  - Error format: stable `extensions.code` (`UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `VALIDATION_FAILED`, `BUSINESS_RULE`) and pt-BR messages. Unknown errors are logged and returned as a generic message.
  - CSRF prevention stays on.
  - A `health` query.
- Logging: Nest logger with request id.

## Acceptance criteria

- [ ] `pnpm --filter api dev` starts and `query { health }` answers.
- [ ] Boot fails with a clear message when a required env var is missing.
- [ ] Integration test for `health` and for the error format.

## Dependencies to confirm

- `@nestjs/graphql`, `@nestjs/apollo`, `@apollo/server`, `graphql`, `zod`.
