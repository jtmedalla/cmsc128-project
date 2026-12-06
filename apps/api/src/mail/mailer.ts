import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** What happened to a message; `send` never throws. */
export type MailResult =
  | { status: 'sent' }
  | { status: 'disabled' }
  | { status: 'failed'; error: Error };

/** `nia@example.com` -> `n***@example.com`, to keep addresses out of logs. */
export function maskAddress(address: string) {
  const at = address.lastIndexOf('@');
  return at > 0 ? `${address[0]}***${address.slice(at)}` : '***';
}

/** Sends email over SMTP, or logs it when SMTP isn't configured. */
@Injectable()
export class Mailer {
  private readonly logger = new Logger(Mailer.name);
  private readonly transport: Transporter | null;

  constructor() {
    this.transport = env.SMTP_HOST
      ? createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_PORT === 465,
          auth: env.SMTP_USER
            ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
            : undefined,
          // Bound each stage so a dead server fails the send instead of hanging it.
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 20_000,
        })
      : null;
  }

  get enabled() {
    return this.transport !== null;
  }

  async send(mail: Mail): Promise<MailResult> {
    if (!this.transport) {
      // Not the body: it can hold secrets, such as an invite link.
      this.logger.log(
        `Email disabled, not sent to ${maskAddress(mail.to)}: ${mail.subject}`,
      );
      return { status: 'disabled' };
    }
    try {
      await this.transport.sendMail({ from: env.MAIL_FROM, ...mail });
      return { status: 'sent' };
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error(String(cause));
      this.logger.warn(
        `Sending to ${maskAddress(mail.to)} failed: ${error.message}`,
      );
      return { status: 'failed', error };
    }
  }
}
