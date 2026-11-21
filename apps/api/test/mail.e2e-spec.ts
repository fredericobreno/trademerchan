import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { MailService } from '../src/core/mail/mail.service.js';
import { passwordResetMail } from '../src/core/mail/templates.js';

const MAILPIT = 'http://localhost:8025/api/v1';

/** Runs against the local Mailpit (`pnpm db:up`). */
describe('e-mail (e2e)', () => {
  let app: INestApplication;
  let mail: MailService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    mail = app.get(MailService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('delivers a branded e-mail to Mailpit', async () => {
    const to = `mail-test-${Date.now()}@example.com`;
    await mail.deliver(
      to,
      passwordResetMail(
        {
          appName: 'Aurora Vendas',
          logoUrl: 'http://cdn/logo.png',
          primaryColor: '#c2410c',
        },
        'Ana',
        'http://aurora.localhost:5173/definir-senha?token=abc',
      ),
      'Aurora Vendas',
    );
    const res = await fetch(
      `${MAILPIT}/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const body = (await res.json()) as {
      messages: { ID: string; Subject: string; From: { Name: string } }[];
    };
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0]?.Subject).toBe(
      'Recuperação de senha do Aurora Vendas',
    );
    expect(body.messages[0]?.From.Name).toBe('Aurora Vendas');
    const message = (await (
      await fetch(`${MAILPIT}/message/${body.messages[0]?.ID}`)
    ).json()) as { HTML: string };
    expect(message.HTML).toContain('http://cdn/logo.png');
  });

  it('does not throw when the transport fails', async () => {
    const broken = new MailService(
      {
        get: () => undefined,
        getOrThrow: (key: string) =>
          ({
            SMTP_HOST: '127.0.0.1',
            SMTP_PORT: 1,
            MAIL_FROM: 'x@y',
            APP_URL_TEMPLATE: 'x',
          })[key],
      } as unknown as ConfigService,
      undefined as never,
      undefined as never,
    );
    await expect(
      broken.deliver('a@b.c', { subject: 's', html: 'h', text: 't' }),
    ).resolves.toBeUndefined();
  });
});
