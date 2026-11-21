import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

const brandVar = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue('--brand')
      .trim(),
  );

test('shows each tenant brand before login', async ({ page }) => {
  await page.goto(tenantUrl('boasafra', '/login'));
  await expect(page.getByText('Boa Safra', { exact: true })).toBeVisible();
  await expect.poll(() => brandVar(page)).toBe('#15803d');
  await expect(page).toHaveTitle('Boa Safra');

  await page.goto(tenantUrl('horizonte', '/login'));
  await expect(page.getByText('Empresa suspensa')).toBeVisible();
});

test('the ADMIN changes the white-label and it applies at once', async ({
  page,
}) => {
  await login(page, PERSONAS.ana);
  await page.goto(tenantUrl('aurora', '/empresa/white-label'));
  await page.getByLabel('Nome do app').fill('Aurora Mais');
  await page.getByLabel('Cor primária', { exact: true }).fill('#1d4ed8');
  await page.getByRole('button', { name: 'Salvar e aplicar' }).click();
  await expect(page.getByText('White-label aplicado.')).toBeVisible();
  await expect.poll(() => brandVar(page)).toBe('#1d4ed8');
  await expect(page).toHaveTitle('Aurora Mais');
});
