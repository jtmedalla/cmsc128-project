import { Global, Module } from '@nestjs/common';
import { Mailer } from './mailer.js';

/** Outgoing email for any module (platform). */
@Global()
@Module({ providers: [Mailer], exports: [Mailer] })
export class MailModule {}
