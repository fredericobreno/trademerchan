import { expect, test } from '@playwright/test';
import { mockCep } from './support/cep';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the ADMIN creates a branch with CEP lookup and a group', async ({
  page,
}) => {
  await mockCep(page);
  await login(page, PERSONAS.ana);
  await page.goto(tenantUrl('aurora', '/empresa/filiais'));
  await page.getByRole('button', { name: 'Novo filial' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Código *')).toHaveValue('5');
  await dialog.getByLabel('Nome *').fill('Crato');
  await dialog.getByLabel('CEP').fill('63100-000');
  await dialog.getByRole('button', { name: 'Buscar' }).click();
  await expect(dialog.getByLabel('Cidade')).toHaveValue('Crato');
  await dialog.getByLabel('Número').fill('10');
  await dialog.getByRole('combobox', { name: 'Grupo' }).click();
  await page.getByRole('option', { name: 'Interior' }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();

  const row = page.getByRole('row', { name: /Crato/ });
  await expect(row).toContainText('Interior');
  await expect(row).toContainText('Rua Dr. João Pessoa, 10');
});

test('the ADMIN deletes a group and its branches lose it', async ({ page }) => {
  await login(page, PERSONAS.ana);
  await page.goto(tenantUrl('aurora', '/empresa/grupos'));
  const capital = page.getByRole('row', { name: /Capital/ });
  await expect(capital).toContainText('Centro, Norte');
  await capital.getByRole('button', { name: 'Excluir' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Excluir' })
    .click();
  await expect(page.getByRole('row', { name: /Capital/ })).toHaveCount(0);
  await page.goto(tenantUrl('aurora', '/empresa/filiais'));
  await expect(page.getByRole('row', { name: /^1 Centro/ })).not.toContainText(
    'Capital',
  );
});
