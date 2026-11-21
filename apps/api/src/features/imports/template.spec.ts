import { readFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import { IMPORT_SHEETS } from 'shared';

describe('import template', () => {
  it('the committed template matches the sheet definitions', async () => {
    const buffer = await readFile(
      new URL(
        '../../../../web/public/templates/importacao.xlsx',
        import.meta.url,
      ),
    );
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    for (const sheet of IMPORT_SHEETS) {
      const ws = wb.getWorksheet(sheet.name);
      expect(ws, sheet.name).toBeDefined();
      const headers = ((ws?.getRow(1).values ?? []) as unknown[]).slice(1);
      expect(headers).toEqual(sheet.columns.map((c) => c.header));
    }
  });
});
