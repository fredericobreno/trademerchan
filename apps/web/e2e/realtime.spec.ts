import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('an order created by the OPERATOR shows up for the BACK_OFFICE without reload', async ({
  page,
  browser,
}) => {
  await login(page, PERSONAS.carla);
  await page.goto(tenantUrl('aurora', '/pedidos'));
  await expect(page.getByRole('link', { name: '#1041' })).toBeVisible();
  await page.waitForTimeout(1000);

  const other = await browser.newContext();
  const eva = await other.newPage();
  await login(eva, PERSONAS.eva);
  await eva.goto(tenantUrl('aurora', '/pedidos/novo'));
  await eva.getByRole('button', { name: 'Dois Irmãos' }).click();
  await eva
    .getByRole('button', { name: 'Aumentar Óleo de soja — 900 ml' })
    .click();
  await eva.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(eva.getByText('Pedido enviado.')).toBeVisible();
  const heading = await eva
    .getByRole('heading', { name: /Pedido #\d+/ })
    .innerText();
  await other.close();

  const number = heading.replace('Pedido ', '');
  await expect(page.getByRole('link', { name: number })).toBeVisible({
    timeout: 10_000,
  });
  await expect(
    page.getByRole('button', { name: 'Notificações' }).locator('span'),
  ).toBeVisible();
});
