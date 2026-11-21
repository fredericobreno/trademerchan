import { expect, test } from '@playwright/test';
import { login, PERSONAS } from './support/personas';

test('opening a notification of another branch switches to it', async ({
  page,
}) => {
  await login(page, PERSONAS.diego);
  await page.getByRole('button', { name: 'Centro' }).click();
  await expect(page.getByText('Filial Centro')).toBeVisible();

  await page.getByRole('button', { name: 'Notificações' }).click();
  await page.getByRole('button', { name: /Pedido entregue/ }).click();
  await expect(page.getByText('Filial Norte')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Notificações' }),
  ).toBeVisible();
});
