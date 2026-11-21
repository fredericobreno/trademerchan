import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { onAfterCommit } from '../database/prisma.service.js';
import type { MailContent } from './templates.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter;
  private readonly from: string;
  private readonly urlTemplate: string;

  constructor(config: ConfigService) {
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASS');
    this.transport = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port: config.getOrThrow<number>('SMTP_PORT'),
      secure: config.get<boolean>('SMTP_SECURE') ?? false,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
    this.from = config.getOrThrow<string>('MAIL_FROM');
    this.urlTemplate = config.getOrThrow<string>('APP_URL_TEMPLATE');
  }

  /** Web app URL of a tenant, e.g. `http://aurora.localhost:5173/path`. */
  appUrl(subdomain: string, path: string) {
    return `${this.urlTemplate.replace('{subdomain}', subdomain)}${path}`;
  }

  /**
   * Sends after the current transaction commits. A failure is logged and
   * dropped (no retry), never failing the request.
   */
  send(to: string, content: MailContent, fromName?: string) {
    onAfterCommit(() => this.deliver(to, content, fromName));
  }

  async deliver(to: string, content: MailContent, fromName?: string) {
    try {
      await this.transport.sendMail({
        from: fromName ? { name: fromName, address: this.from } : this.from,
        to,
        subject: content.subject,
        html: content.html,
        text: content.text,
      });
    } catch (error) {
      this.logger.error(
        `E-mail to ${to} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
