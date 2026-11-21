import { expect, test } from '@playwright/test';
import { mockCep } from './support/cep';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the BRANCH_ADMIN creates a client with CEP lookup', async ({ page }) => {
  await mockCep(page);
  await login(page, PERSONAS.bruno);
  await page.goto(tenantUrl('aurora', '/clientes'));
  await page.getByRole('button', { name: 'Novo cliente' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('CNPJ *').fill('78.901.234/0001-05');
  await dialog.getByLabel('Razão social *').fill('Mercado Crato Ltda');
  await dialog.getByLabel('CEP').fill('63100-000');
  await dialog.getByRole('button', { name: 'Buscar' }).click();
  await expect(dialog.getByLabel('Cidade')).toHaveValue('Crato');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('row', { name: /Mercado Crato/ })).toContainText(
    'Crato/CE',
  );
});

test('an OPERATOR reads clients but cannot create @mobile', async ({
  page,
}) => {
  await login(page, PERSONAS.eva);
  await page.goto(tenantUrl('aurora', '/clientes'));
  await expect(page.getByText('Bom Preço').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Novo cliente' })).toHaveCount(
    0,
  );
});
