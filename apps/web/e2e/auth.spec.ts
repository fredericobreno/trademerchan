import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test.describe('login and session', () => {
  test('logs in and survives a reload @mobile', async ({ page }) => {
    await login(page, PERSONAS.carla);
    await expect(page.getByText('Filial Centro')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Filial Centro')).toBeVisible();
    await page.goto(tenantUrl('aurora', '/'));
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('shows the error for a wrong password', async ({ page }) => {
    await login(page, PERSONAS.hugo, {
      password: 'Errada123',
      expectSuccess: false,
    });
    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
  });

  test('logs out from the user menu', async ({ page }) => {
    await login(page, PERSONAS.carla);
    await page.getByRole('button', { name: /Carla Mendes/ }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto(tenantUrl('aurora', '/'));
    await expect(page).toHaveURL(/\/login/);
  });
});
