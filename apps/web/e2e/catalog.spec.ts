import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the BRANCH_ADMIN creates a branch product and cannot edit company ones', async ({
  page,
}) => {
  await login(page, PERSONAS.bruno);
  await page.goto(tenantUrl('aurora', '/produtos'));
  const arroz = page.getByRole('row', { name: /Arroz branco/ });
  await expect(arroz).toContainText('Empresa');
  await expect(arroz.getByRole('button', { name: 'Editar' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Novo produto' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Código *')).toHaveValue('203');
  await dialog.getByLabel('Nome *').fill('Queijo coalho — 1 kg');
  await dialog.getByRole('combobox', { name: 'Marca *' }).click();
  await page.getByRole('option', { name: 'Doce Lar (filial)' }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  const row = page.getByRole('row', { name: /Queijo coalho/ });
  await expect(row).toContainText('Doce Lar');
  await expect(row).toContainText('Centro');
});
