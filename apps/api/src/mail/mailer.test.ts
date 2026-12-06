import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const env: Record<string, unknown> = {};
vi.mock('../config/env.js', () => ({ env }));

const sendMail = vi.fn();
const createTransport = vi.fn<(options: object) => unknown>(() => ({
  sendMail,
}));
vi.mock('nodemailer', () => ({ createTransport }));

const { Mailer } = await import('./mailer.js');

const mail = { to: 'nia@example.com', subject: 'Hi', text: 'Hello' };

describe('Mailer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(env)) delete env[key];
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  it('logs instead of sending without SMTP_HOST', async () => {
    const mailer = new Mailer();
    expect(mailer.enabled).toBe(false);
    expect(await mailer.send(mail)).toEqual({ status: 'disabled' });
    expect(createTransport).not.toHaveBeenCalled();
  });

  it('sends from MAIL_FROM over SMTP', async () => {
    Object.assign(env, {
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: 2525,
      SMTP_USER: 'u',
      SMTP_PASS: 'p',
      MAIL_FROM: 'MIGO <noreply@example.com>',
    });
    sendMail.mockResolvedValue({});
    const mailer = new Mailer();
    expect(await mailer.send(mail)).toEqual({ status: 'sent' });
    expect(createTransport.mock.calls[0]![0]).toMatchObject({
      host: 'smtp.example.com',
      port: 2525,
      secure: false,
      auth: { user: 'u', pass: 'p' },
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: 'MIGO <noreply@example.com>',
      ...mail,
    });
  });

  it('reports a failed send instead of throwing', async () => {
    Object.assign(env, { SMTP_HOST: 'smtp.example.com', MAIL_FROM: 'x@y.z' });
    const error = new Error('ECONNREFUSED');
    sendMail.mockRejectedValue(error);
    expect(await new Mailer().send(mail)).toEqual({ status: 'failed', error });
  });
});
