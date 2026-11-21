import { expect, test } from '@playwright/test';
import { login, tenantUrl } from './support/personas';

const MAILPIT = 'http://localhost:8025/api/v1';

const linkFromMail = async (to: string) => {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(
      `${MAILPIT}/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const body = (await res.json()) as { messages: { ID: string }[] };
    const id = body.messages[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/message/${id}`)).json()) as {
        Text: string;
      };
      const match = msg.Text.match(/https?:\/\/\S+definir-senha\?token=\S+/);
      if (match) return new URL(match[0]);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No e-mail for ${to}`);
};

test('recovers the password through the e-mail link', async ({ page }) => {
  // Hugo is not used by other flows, so changing his password is safe.
  const email = 'hugo@aurora.com.br';
  await fetch(`${MAILPIT}/messages`, { method: 'DELETE' });
  await page.goto(tenantUrl('aurora', '/esqueci-senha'));
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('button', { name: 'Enviar link' }).click();
  await expect(page.getByText('Confira seu e-mail')).toBeVisible();

  const link = await linkFromMail(email);
  await page.goto(tenantUrl('aurora', `${link.pathname}${link.search}`));
  await page.getByLabel('Senha nova').fill('Recuperada1');
  await page.getByLabel('Confirmar senha').fill('Recuperada1');
  await page.getByRole('button', { name: 'Salvar senha' }).click();
  await expect(page).toHaveURL(/\/login/);

  await login(page, email, { password: 'Recuperada1' });
  await expect(page.getByRole('button', { name: 'Empresa' })).toBeVisible();
});
