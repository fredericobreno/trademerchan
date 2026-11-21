import { expect, test } from '@playwright/test';
import { login, PERSONAS } from './support/personas';

test('a multi-branch user picks a branch and switches', async ({ page }) => {
  await login(page, PERSONAS.diego);
  await expect(page.getByText('Escolha a filial')).toBeVisible();
  await page.getByRole('button', { name: 'Norte' }).click();
  await expect(page.getByText('Filial Norte')).toBeVisible();
  await page.getByRole('button', { name: 'Norte' }).click();
  await page.getByRole('menuitem', { name: 'Centro' }).click();
  await expect(page.getByText('Filial Centro')).toBeVisible();
});

test('a single-branch user never sees the switcher', async ({ page }) => {
  await login(page, PERSONAS.carla);
  await expect(page.getByText('Filial Centro')).toBeVisible();
  await expect(page.getByText('Trocar de contexto')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Centro', exact: true }),
  ).toHaveCount(0);
});

test('the ADMIN switches between the company and a branch', async ({
  page,
}) => {
  await login(page, PERSONAS.ana);
  await expect(
    page.getByText('Empresa', { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Empresa' }).click();
  await page.getByRole('menuitem', { name: 'Sobral' }).click();
  await expect(page.getByText('Filial Sobral')).toBeVisible();
  await page.getByRole('button', { name: 'Sobral' }).click();
  await page.getByRole('menuitem', { name: 'Empresa' }).click();
  await expect(page.getByRole('button', { name: 'Empresa' })).toBeVisible();
});
