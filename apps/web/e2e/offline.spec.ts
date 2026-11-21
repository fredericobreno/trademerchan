import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('an order created offline syncs with unavailable items @mobile', async ({
  page,
  context,
}) => {
  await login(page, PERSONAS.diego);
  await page.getByRole('button', { name: 'Centro' }).click();
  await expect(page.getByText('Filial Centro')).toBeVisible();
  // Let the first sync download the branch data.
  await page
    .getByRole('link', { name: 'Novo', exact: true })
    .or(page.getByRole('link', { name: 'Novo pedido' }))
    .first()
    .click();
  await expect(page.getByRole('button', { name: 'Bom Preço' })).toBeVisible();
  await page.waitForTimeout(1000);

  await context.setOffline(true);
  await expect(page.getByText('Você está offline.')).toBeVisible();
  await page.getByRole('button', { name: 'Bom Preço' }).click();
  await page
    .getByRole('button', { name: 'Aumentar Flocão de milho — 500 g' })
    .click();
  await page
    .getByRole('button', { name: 'Aumentar Arroz branco tipo 1 — 5 kg' })
    .click();
  await page.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(page.getByText('Pedido salvo no aparelho')).toBeVisible();
  await expect(page.getByText('Aguardando envio')).toBeVisible();

  await context.setOffline(false);
  await expect(
    page.getByText('1 ação(ões) feitas offline foram enviadas.'),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Aguardando envio')).toHaveCount(0);
  await page.goto(tenantUrl('aurora', '/pedidos'));
  await page
    .getByRole('link', { name: /Bom Preço/ })
    .filter({ visible: true })
    .first()
    .click();
  await expect(
    page.getByText('Indisponível por falta de estoque'),
  ).toBeVisible();
});

test('an offline edit of an order approved meanwhile is rejected and notified', async ({
  page,
  context,
  browser,
}) => {
  await login(page, PERSONAS.eva);
  await page.goto(tenantUrl('aurora', '/pedidos'));
  await page.getByRole('link', { name: '#1040' }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Pedido #1040' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Editar pedido' }).click();
  await expect(
    page.getByLabel('Quantidade de Arroz branco tipo 1 — 5 kg'),
  ).toHaveValue('10');

  await context.setOffline(true);
  await page.getByLabel('Quantidade de Arroz branco tipo 1 — 5 kg').fill('12');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Edição salva no aparelho')).toBeVisible();

  const back = await browser.newContext();
  const carla = await back.newPage();
  await login(carla, PERSONAS.carla);
  await carla.goto(tenantUrl('aurora', '/pedidos'));
  await carla.getByRole('link', { name: '#1040' }).click();
  await carla.getByRole('button', { name: 'Aprovar pedido' }).click();
  await expect(carla.getByText('Pedido aprovado')).toBeVisible();
  await back.close();

  await context.setOffline(false);
  await expect(
    page.getByText('O pedido já foi aprovado: a edição foi recusada.').first(),
  ).toBeVisible({
    timeout: 15_000,
  });
  await page.goto(tenantUrl('aurora', '/notificacoes'));
  await expect(page.getByText('Pedido #1040: edição recusada')).toBeVisible();
});
