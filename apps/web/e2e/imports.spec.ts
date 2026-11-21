import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the ADMIN downloads the template and imports it', async ({ page }) => {
  await login(page, PERSONAS.ana);
  await page.goto(tenantUrl('aurora', '/empresa/importacao'));
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Baixar template' }).click();
  const file = await (await download).path();

  // The untouched template only has example rows: nothing to import.
  await page.getByLabel('Planilha').setInputFiles({
    name: 'importacao.xlsx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await readFile(file),
  });
  await expect(page.getByText('Importação concluída')).toBeVisible();
  await expect(
    page.getByText('Grupos: 0 novo(s), 0 atualizado(s)'),
  ).toBeVisible();
});
