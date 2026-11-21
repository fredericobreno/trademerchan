import { expect, test } from '@playwright/test';
import { login } from './support/personas';

test('the SUPER_ADMIN creates a tenant and opens another one', async ({
  page,
}) => {
  await login(page, 'root@plataforma.app', { subdomain: 'admin' });
  await expect(page.getByRole('heading', { name: 'Empresas' })).toBeVisible();

  await page.getByRole('button', { name: 'Nova empresa' }).click();
  await page.getByLabel('Razão social *').fill('Teste E2E Ltda');
  await page.getByLabel('Nome fantasia *').fill('Teste E2E');
  await page.getByLabel('CNPJ *').fill('11.444.777/0001-61');
  await page.getByLabel('Subdomínio *').fill('teste-e2e');
  await page.getByRole('button', { name: 'Criar empresa' }).click();
  await expect(page.getByRole('heading', { name: 'Teste E2E' })).toBeVisible();

  await page.getByRole('link', { name: '← Empresas' }).click();
  await expect(page.getByRole('link', { name: 'Teste E2E' })).toBeVisible();

  const aurora = page.getByRole('row', { name: /Aurora/ });
  await aurora.getByRole('button', { name: 'Abrir' }).click();
  await expect(page).toHaveURL(/aurora\.localhost/);
  await expect(page.getByRole('button', { name: 'Empresa' })).toBeVisible();
});
