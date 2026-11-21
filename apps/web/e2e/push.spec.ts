import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('a link with ?branch= opens the notification in that branch', async ({
  page,
}) => {
  await login(page, PERSONAS.diego);
  await page.getByRole('button', { name: 'Centro' }).click();
  await expect(page.getByText('Filial Centro')).toBeVisible();
  await page.goto(
    tenantUrl(
      'aurora',
      '/notificacoes?branch=0195f0a0-0004-7000-8000-000000000002',
    ),
  );
  await expect(page.getByText('Filial Norte')).toBeVisible();
  await expect(page).toHaveURL(/\/notificacoes$/);
});
