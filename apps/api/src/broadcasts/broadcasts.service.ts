import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { AdvisoryCreate, BroadcastSummary } from '@repo/shared';
import { ChannelsService } from '../channels/channels.service.js';
import { BroadcastsRepository } from './broadcasts.repository.js';

const MESSAGING_WINDOW_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class BroadcastsService {
  private readonly logger = new Logger(BroadcastsService.name);

  constructor(
    private readonly repository: BroadcastsRepository,
    private readonly channels: ChannelsService,
  ) {}

  findRecentAdvisories(): Promise<BroadcastSummary[]> {
    return this.repository.findRecentAdvisories();
  }

  findAdvisorySummary(id: string): Promise<BroadcastSummary | null> {
    return this.repository.findAdvisorySummary(id);
  }

  async createAdvisory(
    input: AdvisoryCreate,
    responderId: string,
  ): Promise<BroadcastSummary> {
    const sentAt = new Date();
    const messageBody = `${input.title}\n\n${input.message}`;
    const { id, recipients } = await this.repository.createAdvisory({
      createdBy: responderId,
      messageBody,
      targetBarangayIds: input.targetBarangayIds,
      targetHazards: input.targetHazards,
      targetLandTypes: input.targetLandTypes,
      sentAt,
    });

    await Promise.all(
      recipients.map(async (recipient) => {
        if (
          sentAt.getTime() - recipient.lastInboundAt.getTime() >=
          MESSAGING_WINDOW_MS
        ) {
          await this.repository.updateDeliveryStatus(
            recipient.deliveryId,
            'outside_window',
            null,
          );
          return;
        }

        try {
          await this.channels.send(
            recipient.residentId,
            recipient.channel,
            messageBody,
          );
        } catch (error) {
          this.logger.error(
            'Broadcast delivery failed',
            error instanceof Error ? error.stack : String(error),
          );
          await this.repository.updateDeliveryStatus(
            recipient.deliveryId,
            'failed',
            null,
          );
          return;
        }

        await this.repository.updateDeliveryStatus(
          recipient.deliveryId,
          'sent',
          sentAt,
        );
      }),
    );

    const summary = await this.repository.findAdvisorySummary(id);
    if (!summary) {
      throw new InternalServerErrorException(
        'The created advisory summary could not be loaded',
      );
    }
    return summary;
  }
}
