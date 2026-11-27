# imports/01 · Template

- **Depends on:** stock/02, users/01, clients/01
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`ImportPage`)
- **Rules:** [business-rules.md › Migração de dados](../../business-rules.md#migração-de-dados), [technical.md › Importação de dados](../../technical.md#importação-de-dados)

## Goal

Provide the static `.xlsx` template the ADMIN fills in.

## Scope

- Script in `apps/api` (or `packages/shared`) that generates `apps/web/public/templates/importacao.xlsx` with ExcelJS:
  - Sheets in the processing order: Grupos, Filiais, Marcas, Produtos, Estoque, Clientes, Usuários.
  - Fixed headers (required ones marked with `*`), one example row per sheet, dropdowns for Papel and UF.
- The sheet and column definitions live in one module, reused by `imports/02` to parse and report errors.
- **Web `features/imports`:** import page with the template download link.

## Acceptance criteria

- [ ] The generated file opens in Excel and LibreOffice with working dropdowns.
- [ ] A test fails if the template and the parser definitions diverge.

## Dependencies to confirm

- `exceljs`.
