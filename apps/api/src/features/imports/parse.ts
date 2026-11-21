import ExcelJS from 'exceljs';
import { IMPORT_SHEETS, type SheetDef } from 'shared';

export type ImportIssue = {
  sheet: string;
  row: number;
  column: string;
  message: string;
};

export type SheetRow = { row: number; values: Record<string, string> };

export type ParsedWorkbook = Record<SheetDef['key'], SheetRow[]>;

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ');

/** Same text as the example row of the template: the user left it there. */
const isExample = (sheet: SheetDef, values: Record<string, string>) =>
  sheet.columns.every(
    (c) =>
      normalize(String(sheet.example[c.key] ?? '')) === (values[c.key] ?? ''),
  );

/**
 * Reads the workbook into rows keyed by column. Headers are matched by text,
 * so column order does not matter. Empty rows and the example row are skipped.
 */
export const parseWorkbook = async (buffer: Buffer) => {
  const wb = new ExcelJS.Workbook();
  const issues: ImportIssue[] = [];
  try {
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    issues.push({
      sheet: '—',
      row: 0,
      column: '—',
      message: 'Arquivo inválido: envie a planilha .xlsx do template.',
    });
    return { rows: null, issues };
  }
  const rows = {} as ParsedWorkbook;
  for (const sheet of IMPORT_SHEETS) {
    rows[sheet.key] = [];
    const ws = wb.getWorksheet(sheet.name);
    if (!ws) {
      issues.push({
        sheet: sheet.name,
        row: 0,
        column: '—',
        message: 'Aba não encontrada. Use o template.',
      });
      continue;
    }
    const headerIndex = new Map<string, number>();
    ws.getRow(1).eachCell((cell, col) => {
      headerIndex.set(normalize(cell.text), col);
    });
    const missing = sheet.columns.filter((c) => !headerIndex.has(c.header));
    for (const c of missing) {
      issues.push({
        sheet: sheet.name,
        row: 1,
        column: c.header,
        message: 'Coluna não encontrada.',
      });
    }
    if (missing.length > 0) continue;
    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const values: Record<string, string> = {};
      for (const c of sheet.columns) {
        values[c.key] = normalize(
          row.getCell(headerIndex.get(c.header) as number).text ?? '',
        );
      }
      if (Object.values(values).every((v) => v === '')) continue;
      if (r === 2 && isExample(sheet, values)) continue;
      rows[sheet.key].push({ row: r, values });
    }
  }
  return { rows, issues };
};
