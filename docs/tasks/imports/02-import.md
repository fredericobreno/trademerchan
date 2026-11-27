# imports/02 · Import

- **Depends on:** imports/01
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`ImportPage`: error table and success summary)
- **Rules:** [business-rules.md › Migração de dados](../../business-rules.md#migração-de-dados), [technical.md › Importação de dados](../../technical.md#importação-de-dados)

## Goal

ADMIN and SUPER_ADMIN import the spreadsheet all-or-nothing.

## Scope

- **API (ADMIN, company context):**
  - Upload endpoint (transport to confirm, see [README](../README.md#decisions-to-confirm-before-the-task-that-needs-them)); max 5 MB; synchronous.
  - Parse with ExcelJS; validate every row with Zod (shared validators); resolve references by code across sheets and existing data; collect every error as sheet, row, column, reason.
  - Any error → nothing is written; return the error list.
  - No error → one transaction, sheets in order, upsert by code (never delete):
    - Branch/company scope by the "Filial" column; brand/product scope rules.
    - Stock: `IMPORT` ledger row with the difference to the current `on_hand`; new `on_hand` below `reserved` is a validation error; minimum alert rules apply.
    - Users: one row per branch; inconsistent name/e-mail/CPF across rows is an error; roles BRANCH_ADMIN, BACK_OFFICE, OPERATOR only; new users get the first access e-mail after commit.
  - Summary: created/updated counts per sheet. Audit row with the summary.
- **Web:** upload, progress, error table (sheet, row, column, reason), success summary.

## Acceptance criteria

- [ ] Integration tests with fixture files: valid file; one error per rule; re-import of the same file changes nothing (no ledger rows for unchanged stock).
- [ ] Integration test: an error in the last sheet leaves the database untouched.
- [ ] E2E: import the fixture and see the summary.

## Dependencies to confirm

- `exceljs` (already from `imports/01`).
