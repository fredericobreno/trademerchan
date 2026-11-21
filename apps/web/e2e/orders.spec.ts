import { expect, test } from '@playwright/test';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the OPERATOR creates, edits and cancels an order on the phone @mobile', async ({
  page,
}) => {
  await login(page, PERSONAS.eva);
  await page.getByRole('link', { name: 'Novo' }).click();
  await page.getByRole('button', { name: 'Dois Irmãos' }).click();
  await page
    .getByRole('button', { name: 'Aumentar Açúcar cristal — 2 kg' })
    .click();
  await page
    .getByRole('button', { name: 'Aumentar Açúcar cristal — 2 kg' })
    .click();
  await page.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(
    page.getByText('Pedido enviado. O estoque foi reservado.'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Pedido #\d+/ }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Editar pedido' }).click();
  await page.getByLabel('Quantidade de Açúcar cristal — 2 kg').fill('5');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Pedido atualizado.')).toBeVisible();
  await expect(page.getByRole('row', { name: /Açúcar cristal/ })).toContainText(
    '5',
  );

  await page.getByRole('button', { name: 'Cancelar pedido' }).click();
  await page.getByLabel('Justificativa *').fill('Cliente desistiu');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancelar pedido' })
    .click();
  await expect(page.getByText('Pedido cancelado.')).toBeVisible();
});

test('the BACK_OFFICE approves #1041 partially and delivers it', async ({
  page,
}) => {
  await login(page, PERSONAS.carla);
  await page.goto(tenantUrl('aurora', '/pedidos'));
  await page.getByRole('link', { name: '#1041' }).click();
  await expect(page.getByText('Indisponível na sincronização')).toBeVisible();
  await expect(page.getByLabel('Aprovar Flocão de milho — 500 g')).toHaveValue(
    '0',
  );
  await page.getByLabel('Aprovar Feijão carioca — 1 kg').fill('15');
  await page.getByRole('button', { name: 'Aprovar pedido' }).click();
  await expect(page.getByText('Em separação').first()).toBeVisible();
  await expect(page.getByRole('row', { name: /Feijão carioca/ })).toContainText(
    '15',
  );

  await page.getByRole('link', { name: 'Lista de separação' }).click();
  await expect(
    page.getByRole('heading', { name: /Lista de separação — Pedido #1041/ }),
  ).toBeVisible();
  await expect(page.getByRole('row', { name: /A-01-1/ })).toContainText(
    'Arroz',
  );
  await page.getByRole('link', { name: '← Voltar' }).click();

  await page.getByRole('button', { name: 'Marcar em trânsito' }).click();
  await expect(page.getByText('Pedido em trânsito.')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar entregue' }).click();
  await expect(page.getByText('Pedido entregue.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Voltar um passo' }),
  ).toHaveCount(0);
});

test('a returned order puts the stock back', async ({ page }) => {
  await login(page, PERSONAS.carla);
  await page.goto(tenantUrl('aurora', '/estoque'));
  const arroz = page.getByRole('row', { name: /Arroz branco/ });
  const before = Number(await arroz.getByRole('cell').nth(3).textContent());

  await page.goto(tenantUrl('aurora', '/pedidos'));
  await page.getByRole('link', { name: '#1038' }).click();
  await page.getByRole('button', { name: 'Cliente recusou (retorno)' }).click();
  await page.getByLabel('Justificativa *').fill('Loja fechada');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Registrar retorno' })
    .click();
  await expect(page.getByText('Retorno registrado')).toBeVisible();

  await page.goto(tenantUrl('aurora', '/estoque'));
  await expect(
    page
      .getByRole('row', { name: /Arroz branco/ })
      .getByRole('cell')
      .nth(3),
  ).toHaveText(String(before + 15));
});

test('the OPERATOR sees the history of a client', async ({ page }) => {
  await login(page, PERSONAS.eva);
  await page.goto(tenantUrl('aurora', '/clientes'));
  await page
    .getByRole('link', { name: /Mercadinho São José/ })
    .first()
    .click();
  await expect(page.getByText('Histórico de pedidos')).toBeVisible();
  await expect(page.getByText('#1041')).toBeVisible();
});
