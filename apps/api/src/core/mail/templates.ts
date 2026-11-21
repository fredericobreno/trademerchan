export type MailBranding = {
  appName: string;
  logoUrl: string | null;
  primaryColor: string;
};

export type MailContent = { subject: string; html: string; text: string };

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Base layout with the tenant logo, app name and primary color. */
export const layout = (
  branding: MailBranding,
  title: string,
  paragraphs: string[],
  action?: { label: string; url: string },
): Pick<MailContent, 'html' | 'text'> => {
  const color = /^#[0-9a-f]{6}$/i.test(branding.primaryColor)
    ? branding.primaryColor
    : '#0f766e';
  const header = branding.logoUrl
    ? `<img src="${escapeHtml(branding.logoUrl)}" alt="${escapeHtml(branding.appName)}" height="40" style="display:block">`
    : `<strong style="font-size:20px;color:${color}">${escapeHtml(branding.appName)}</strong>`;
  const button = action
    ? `<p><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:${color};color:#fff;text-decoration:none;font-weight:600">${escapeHtml(action.label)}</a></p>
<p style="font-size:12px;color:#6b7280">Se o botão não funcionar, copie este endereço: ${escapeHtml(action.url)}</p>`
    : '';
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#111827">
<div style="max-width:520px;margin:24px auto;background:#fff;border-radius:12px;padding:24px">
${header}
<h1 style="font-size:18px;margin:24px 0 12px">${escapeHtml(title)}</h1>
${paragraphs.map((p) => `<p style="line-height:1.5">${escapeHtml(p)}</p>`).join('\n')}
${button}
</div></body></html>`;
  const text = [
    branding.appName,
    '',
    title,
    '',
    ...paragraphs,
    ...(action ? ['', `${action.label}: ${action.url}`] : []),
  ].join('\n');
  return { html, text };
};

export const firstAccessMail = (
  branding: MailBranding,
  name: string,
  url: string,
): MailContent => ({
  subject: `Seu acesso ao ${branding.appName}`,
  ...layout(
    branding,
    `Olá, ${name}`,
    [
      `Você recebeu acesso ao ${branding.appName}.`,
      'Defina sua senha pelo botão abaixo. O link vale 72 horas e pode ser usado uma vez.',
      'Se ele expirar, use "Esqueci minha senha" na tela de login.',
    ],
    { label: 'Definir senha', url },
  ),
});

export const passwordResetMail = (
  branding: MailBranding,
  name: string,
  url: string,
): MailContent => ({
  subject: `Recuperação de senha do ${branding.appName}`,
  ...layout(
    branding,
    `Olá, ${name}`,
    [
      'Recebemos um pedido para redefinir sua senha.',
      'O link vale 1 hora e pode ser usado uma vez. Se você não pediu, ignore este e-mail.',
    ],
    { label: 'Redefinir senha', url },
  ),
});
