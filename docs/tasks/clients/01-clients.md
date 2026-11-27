# clients/01 · Clients

- **Depends on:** branches/02
- **Prototype:** `apps/prototype/src/pages/clients.tsx`
- **Rules:** [business-rules.md › Clientes](../../business-rules.md#clientes), [business-rules.md › Cadastros › Desativação](../../business-rules.md#desativação)

## Goal

BRANCH_ADMIN manages the branch's clients; everyone in the branch can see them.

## Scope

- **`clients.prisma`:** `Client` (`code`, `branchId`, `cnpj`, `legalName`, `tradeName`, address fields, contact name/phone/e-mail, `active`). Unique `(tenantId, cnpj)`.
- **API:**
  - BRANCH_ADMIN creates, edits, deactivates and reactivates clients of the selected branch. The branch never changes.
  - OPERATOR and BACK_OFFICE: read-only list and detail.
  - CNPJ already used in another branch → `CONFLICT` naming that branch.
- **Web `features/clients`:** list (search by name/CNPJ/code), form with CEP lookup (`lib/cep.ts`), detail page. Order history on the detail comes in `orders/03`.

## Acceptance criteria

- [ ] Integration tests: invalid CNPJ, duplicated CNPJ across branches, OPERATOR cannot mutate.
- [ ] E2E: BRANCH_ADMIN creates a client with CEP lookup.

## Dependencies to confirm

- None.
