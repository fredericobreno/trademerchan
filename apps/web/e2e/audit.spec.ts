import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the ADMIN sees what was changed, with before and after', async ({
  page,
}) => {
  await login(page, PERSONAS.ana);
  await page.goto(tenantUrl('aurora', '/empresa/grupos'));
  await page.getByRole('button', { name: 'Novo grupo' }).click();
  await page.getByRole('dialog').getByLabel('Nome *').fill('Sertão Central');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Salvar' })
    .click();
  await expect(page.getByRole('row', { name: /Sertão Central/ })).toBeVisible();

  await page.goto(tenantUrl('aurora', '/empresa/auditoria'));
  await page
    .getByPlaceholder('Buscar por pessoa ou descrição')
    .fill('Sertão Central');
  await page
    .getByRole('cell', { name: /Criou o grupo .* Sertão Central/ })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    '"name": "Sertão Central"',
  );
});
