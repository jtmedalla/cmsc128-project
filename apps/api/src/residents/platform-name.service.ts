import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { Thread } from 'chat';
import { ChannelsService } from '../channels/channels.service.js';
// The feed belongs to triage; a filled name only asks it to refresh.
import { ReportsService } from '../triage/reports.service.js';
import { ResidentsService } from './residents.service.js';

/**
 * Names a new resident after the name they go by on the platform, such as
 * their Facebook name, so responders have a name from the first report.
 * Residents can correct it from their profile.
 */
@Injectable()
export class PlatformNameService implements OnModuleInit {
  private readonly logger = new Logger(PlatformNameService.name);

  constructor(
    private readonly channels: ChannelsService,
    private readonly residents: ResidentsService,
    private readonly reports: ReportsService,
  ) {}

  onModuleInit() {
    this.channels.onMessage(
      (thread, _message, { residentId, firstContact }) => {
        // Not awaited: the lookup calls the platform, and the reply to what may
        // be an emergency mustn't wait on it.
        if (firstContact) void this.fill(thread, residentId);
        return Promise.resolve();
      },
    );
  }

  /**
   * Saves the sender's platform name, unless they have a name. The lookup can
   * finish after their first report reached the feed unnamed, so the feed is
   * told to refresh. Never throws.
   */
  async fill(thread: Thread, residentId: string) {
    try {
      const name = await this.channels.senderName(thread);
      if (name && (await this.residents.fillName(residentId, name))) {
        await this.reports.publishResidentChanged(residentId);
      }
    } catch (error) {
      this.logger.error(`Saving a platform name failed: ${String(error)}`);
    }
  }
}
