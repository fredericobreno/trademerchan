import { firstAccessMail, layout } from './templates.js';

const branding = {
  appName: 'Aurora <Vendas>',
  logoUrl: null,
  primaryColor: '#c2410c',
};

describe('mail templates', () => {
  it('escapes tenant values and uses the primary color', () => {
    const { html } = layout(branding, 'Título', ['<script>']);
    expect(html).toContain('Aurora &lt;Vendas&gt;');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('#c2410c');
  });

  it('falls back to a safe color', () => {
    const { html } = layout({ ...branding, primaryColor: 'red;x' }, 'T', []);
    expect(html).toContain('#0f766e');
  });

  it('builds the first access e-mail with the link in text too', () => {
    const mail = firstAccessMail(branding, 'Ana', 'http://x/definir-senha?t=1');
    expect(mail.subject).toBe('Seu acesso ao Aurora <Vendas>');
    expect(mail.text).toContain('http://x/definir-senha?t=1');
    expect(mail.text).toContain('72 horas');
  });
});
