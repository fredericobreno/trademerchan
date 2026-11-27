# catalog/01 · Brands

- **Depends on:** branches/02, foundation/07
- **Prototype:** `apps/prototype/src/pages/catalog.tsx` (`BrandsPage`)
- **Rules:** [business-rules.md › Produtos e marcas](../../business-rules.md#produtos-e-marcas), [business-rules.md › Cadastros › Desativação](../../business-rules.md#desativação)

## Goal

Manage brands at company level (ADMIN) and at branch level (BRANCH_ADMIN).

## Scope

- **`catalog.prisma`:** `Brand` (`code`, `name`, `imageKey`, `branchId` nullable = company brand, `active`).
- **API:**
  - ADMIN in company context manages company brands; BRANCH_ADMIN manages brands of their branch and sees company brands read-only.
  - Deactivating a brand hides its products from order creation; balances stay.
- **Web `features/catalog`:** brands page with scope badge, image upload.

## Acceptance criteria

- [ ] Integration tests: BRANCH_ADMIN cannot edit company brands nor brands of another branch.
- [ ] Image key stored and public URL returned.

## Dependencies to confirm

- None.
