# foundation/01 · Workspace and shared package

- **Depends on:** —
- **Prototype:** `apps/prototype/src/lib/format.ts`, `apps/prototype/src/mock/types.ts`
- **Rules:** [technical.md › Stack](../../technical.md#stack), [technical.md › Estrutura de pastas](../../technical.md#estrutura-de-pastas)

## Goal

Create `packages/shared` with the feature-based layout and move the domain constants and validators already written in the prototype into it.

## Scope

- Add `packages/*` to `pnpm-workspace.yaml`.
- Create `packages/shared` (`name: "shared"`, ESM, TypeScript, Vitest), consumed by `api` and `web` as `workspace:*`.
- Layout: `src/core/`, one folder per feature (empty until the feature task), `src/generated/` (git-ignored).
- `src/core/`:
  - Roles: `Role`, `ROLE_ORDER`, `roleAtLeast(role, min)`, `rolesBelow(role)`.
  - Order statuses: `OrderStatus`, `FINAL_STATUSES`, allowed transitions (`nextStatuses`, `previousStatus`).
  - Stock ledger types.
  - Validators: `isValidCnpj`, `isValidCpf`, `isStrongPassword`, `SUBDOMAIN_PATTERN`, `RESERVED_SUBDOMAINS`, CEP format.
  - pt-BR labels used by both API (e-mails, notifications) and web.
- Add the package to the Turbo pipeline (`build` before `api` and `web`).

## Acceptance criteria

- [ ] `api` and `web` import from `shared` and build.
- [ ] Validators have unit tests with valid, invalid and edge cases (repeated digits for CNPJ/CPF, reserved subdomains, 3 and 63 characters).
- [ ] Role helpers have unit tests for every pair of roles.

## Dependencies to confirm

- None (Vitest and TypeScript are already in the repo).
