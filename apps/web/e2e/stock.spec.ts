import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the BACK_OFFICE registers an entry and sees it in the history', async ({
  page,
}) => {
  await login(page, PERSONAS.carla);
  await page.goto(tenantUrl('aurora', '/estoque'));
  const row = page.getByRole('row', { name: /Açúcar cristal/ });
  await row.getByRole('button', { name: 'Entrada' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Quantidade (unidades) *').fill('7');
  await dialog.getByLabel('Observação').fill('Compra semanal');
  await dialog.getByRole('button', { name: 'Confirmar' }).click();
  await expect(row).toContainText('52');

  await row.getByRole('link', { name: 'Histórico' }).click();
  const first = page.getByRole('row').nth(1);
  await expect(first).toContainText('Entrada');
  await expect(first).toContainText('+7');
  await expect(first).toContainText('Compra semanal');
});

test('the ADMIN transfers from Centro to Norte', async ({ page }) => {
  await login(page, PERSONAS.ana);
  await page.goto(tenantUrl('aurora', '/empresa/transferencias'));
  await page.getByRole('button', { name: 'Nova transferência' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Produto da empresa *' }).click();
  await page.getByRole('option', { name: /107 — Macarrão/ }).click();
  await dialog.getByRole('combobox', { name: 'Origem *' }).click();
  await page.getByRole('option', { name: 'Centro' }).click();
  await dialog.getByRole('combobox', { name: 'Destino *' }).click();
  await page.getByRole('option', { name: 'Norte' }).click();
  await dialog.getByLabel('Quantidade *').fill('20');
  await dialog.getByLabel('Justificativa *').fill('Reforço para a promoção');
  await dialog.getByRole('button', { name: 'Transferir' }).click();
  await expect(page.getByRole('row', { name: /Macarrão/ })).toContainText(
    'Centro → Norte',
  );

  await page.getByRole('button', { name: 'Empresa' }).click();
  await page.getByRole('menuitem', { name: 'Norte' }).click();
  await expect(page.getByText('Filial Norte')).toBeVisible();
  await page.getByRole('link', { name: 'Estoque', exact: true }).click();
  await expect(page.getByRole('row', { name: /Macarrão/ })).toContainText('90');
});
