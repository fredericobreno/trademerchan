# foundation/03 · GraphQL contract and codegen

- **Depends on:** foundation/02
- **Rules:** [technical.md › Stack › Contrato GraphQL](../../technical.md#stack)

## Goal

Generate types, Zod schemas and typed web operations from the SDL, and validate every API input with them.

## Scope

- `packages/shared/codegen.ts`:
  - Schema: `src/**/*.graphql`.
  - Outputs in `src/generated/`: resolver types (API), Zod schemas for inputs, and the `client` preset for the web operations (`apps/web/src/features/**/graphql/*.graphql`).
- Scripts: `codegen` and `codegen:watch`. Turbo runs `codegen` before `build`, `dev`, `test` and typecheck.
- API: a `ZodValidationPipe` (or resolver decorator) that validates `args.input` with the generated schema, merged with the hand-written refinements from `src/<feature>/<feature>.schemas.ts`.
- Validation errors map to `VALIDATION_FAILED` with the field path, so the web can show the message next to the field.

## Acceptance criteria

- [ ] Changing an SDL file regenerates types in watch mode and breaks the typecheck where the contract changed.
- [ ] A sample input with a CNPJ refinement is rejected with the field path in the error.
- [ ] `src/generated/` is git-ignored and recreated by `pnpm build` from a clean clone.

## Dependencies to confirm

- `@graphql-codegen/cli`, `@graphql-codegen/typescript`, `@graphql-codegen/typescript-resolvers`, `@graphql-codegen/client-preset`, a Zod schema plugin (e.g. `graphql-codegen-typescript-validation-schema`).
