# catalog/02 · Products

- **Depends on:** catalog/01
- **Prototype:** `apps/prototype/src/pages/catalog.tsx` (`ProductsPage`)
- **Rules:** [business-rules.md › Produtos e marcas](../../business-rules.md#produtos-e-marcas), [business-rules.md › Cadastros › Desativação](../../business-rules.md#desativação)

## Goal

Manage products at company level (ADMIN) and at branch level (BRANCH_ADMIN).

## Scope

- **`catalog.prisma`:** `Product` (`code`, `name`, `brandId`, `description`, `dimensions` free text, `imageKey`, `branchId` nullable, `active`).
- **API:**
  - Company product uses only a company brand. Branch product uses a company brand or a brand of the same branch.
  - Company products appear in every branch; a branch cannot deactivate them. Only ADMIN deactivates them.
  - Deactivation keeps balances, reservations and open orders.
  - `products` query for a branch returns company + branch products, with filters (brand, active, search).
- **Web:** products page with scope badge, brand select filtered by the scope rule, image upload.
- Document in the page the "branch product needed by another branch" procedure (link to the rule); no extra feature.

## Acceptance criteria

- [ ] Integration tests for each brand/scope combination.
- [ ] Integration test: BRANCH_ADMIN cannot deactivate a company product.

## Dependencies to confirm

- None.
