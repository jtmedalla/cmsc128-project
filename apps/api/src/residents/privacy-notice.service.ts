import { Injectable, Logger } from '@nestjs/common';
import type { SourceChannel } from '@repo/shared';
import { ChannelsService } from '../channels/channels.service.js';
import { env } from '../config/env.js';
import { ResidentsRepository } from './residents.repository.js';

/** The privacy notice chat sends before its first reply to a resident (FR41). */
export function privacyNotice() {
  const url = new URL('/privacy', env.WEB_URL).toString();
  return `MDRRMO Miagao keeps what you send here, your Facebook name and the details you give, to respond to incidents and keep official records. Privacy notice: ${url}`;
}

/**
 * Shows residents the privacy notice once, before MIGO answers their first
 * message, and records when in `privacy_notice_at`. The `/report` form shows
 * it on the page instead.
 */
@Injectable()
export class PrivacyNoticeService {
  private readonly logger = new Logger(PrivacyNoticeService.name);

  constructor(
    private readonly channels: ChannelsService,
    private readonly repository: ResidentsRepository,
  ) {}

  /**
   * Sends the notice unless the resident has seen it. A failed send clears
   * the record so the next message tries again. Never throws, so the reply to
   * what may be an emergency still goes out.
   */
  async show(residentId: string, channel: SourceChannel) {
    try {
      if (!(await this.repository.claimPrivacyNotice(residentId))) return;
    } catch (error) {
      this.logger.error(
        `Recording the privacy notice failed: ${String(error)}`,
      );
      return;
    }
    try {
      await this.channels.send(residentId, channel, privacyNotice());
    } catch (error) {
      this.logger.error(`Sending the privacy notice failed: ${String(error)}`);
      await this.repository
        .clearPrivacyNotice(residentId)
        .catch((clearError: unknown) =>
          this.logger.error(
            `Clearing the privacy notice failed: ${String(clearError)}`,
          ),
        );
    }
  }
}
