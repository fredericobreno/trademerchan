import { expect, test } from '@playwright/test';
import { clearMail, latestMailText } from './support/mailpit';
import { login, PERSONAS, tenantUrl } from './support/personas';

test('the BRANCH_ADMIN creates an OPERATOR who receives the first access e-mail', async ({
  page,
}) => {
  await clearMail();
  await login(page, PERSONAS.bruno);
  await page.goto(tenantUrl('aurora', '/usuarios'));
  await expect(
    page.getByRole('heading', { name: 'Usuários da filial' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Novo usuário' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nome *').fill('Nina Rocha');
  await dialog.getByLabel('E-mail *').fill('nina@aurora.com.br');
  await dialog.getByLabel('CPF *').fill('529.982.247-25');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('row', { name: /Nina Rocha/ })).toContainText(
    'Centro: Vendedor',
  );

  const mail = await latestMailText('nina@aurora.com.br');
  expect(mail.Subject).toContain('Seu acesso');
  expect(mail.Text).toContain('/definir-senha?token=');
});

test('the BRANCH_ADMIN cannot edit the account of a BRANCH_ADMIN of another branch', async ({
  page,
}) => {
  await login(page, PERSONAS.bruno);
  await page.goto(tenantUrl('aurora', '/usuarios'));
  const fabio = page.getByRole('row', { name: /Fábio Nunes/ });
  await expect(fabio.getByRole('button', { name: 'Desativar' })).toHaveCount(0);
  await fabio.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByRole('dialog').getByLabel('Nome *')).toHaveAttribute(
    'readonly',
    '',
  );
});
