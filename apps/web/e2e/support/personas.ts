import type { Page } from '@playwright/test';

/** Seed password of every persona (test database only). */
export const SEED_PASSWORD = 'Senha123';

export const PERSONAS = {
  ana: 'ana@aurora.com.br',
  hugo: 'hugo@aurora.com.br',
  bruno: 'bruno@aurora.com.br',
  carla: 'carla@aurora.com.br',
  diego: 'diego@aurora.com.br',
  eva: 'eva@aurora.com.br',
  fabio: 'fabio@aurora.com.br',
} as const;

export const tenantUrl = (subdomain: string, path = '/') =>
  `http://${subdomain}.localhost:5180${path}`;

export const login = async (
  page: Page,
  email: string,
  {
    subdomain = 'aurora',
    password = SEED_PASSWORD,
    expectSuccess = true,
  }: { subdomain?: string; password?: string; expectSuccess?: boolean } = {},
) => {
  await page.goto(tenantUrl(subdomain, '/login'));
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  if (expectSuccess) {
    await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  }
};
