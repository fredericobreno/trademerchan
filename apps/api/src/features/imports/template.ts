import ExcelJS from 'exceljs';
import { IMPORT_ROLES, IMPORT_SHEETS, UFS } from 'shared';

const LISTS = 'Listas';

/**
 * Builds the import template: one sheet per registry, fixed headers, one
 * example row and dropdowns for Papel and UF.
 */
export const buildTemplate = () => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TradeMerchan';
  for (const sheet of IMPORT_SHEETS) {
    const ws = wb.addWorksheet(sheet.name, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    ws.columns = sheet.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.max(14, c.header.length + 4),
    }));
    ws.getRow(1).font = { bold: true };
    const example = ws.addRow(
      sheet.columns.map((c) => sheet.example[c.key] ?? ''),
    );
    example.font = { italic: true, color: { argb: 'FF808080' } };
    sheet.columns.forEach((c, i) => {
      if (!c.list) return;
      const range =
        c.list === 'ROLE'
          ? `${LISTS}!$A$2:$A$${IMPORT_ROLES.length + 1}`
          : `${LISTS}!$B$2:$B$${UFS.length + 1}`;
      for (let row = 2; row <= 1000; row++) {
        ws.getCell(row, i + 1).dataValidation = {
          type: 'list',
          allowBlank: !c.required,
          formulae: [range],
          showErrorMessage: true,
          errorTitle: 'Valor inválido',
          error: 'Escolha um valor da lista.',
        };
      }
    });
  }
  const lists = wb.addWorksheet(LISTS, { state: 'hidden' });
  lists.getCell('A1').value = 'Papel';
  lists.getCell('B1').value = 'UF';
  IMPORT_ROLES.forEach((r, i) => {
    lists.getCell(i + 2, 1).value = r;
  });
  UFS.forEach((u, i) => {
    lists.getCell(i + 2, 2).value = u;
  });
  return wb;
};
