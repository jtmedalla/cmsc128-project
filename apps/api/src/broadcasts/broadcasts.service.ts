import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { AdvisoryCreate, BroadcastSummary } from '@repo/shared';
import { ChannelsService } from '../channels/channels.service.js';
import {
  BroadcastsRepository,
  type BroadcastRecipient,
} from './broadcasts.repository.js';

const MESSAGING_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_CONCURRENT_DELIVERIES = 5;

@Injectable()
export class BroadcastsService {
  private readonly logger = new Logger(BroadcastsService.name);
  private readonly deliveryQueue: Array<() => Promise<void>> = [];
  private activeDeliveries = 0;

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
    return this.deliverAdvisory({
      createdBy: responderId,
      title: input.title,
      messageBody: input.message,
      targetBarangayIds: input.targetBarangayIds,
      targetHazards: input.targetHazards,
      targetLandTypes: input.targetLandTypes,
    });
  }

  async resendAdvisory(
    id: string,
    responderId: string,
  ): Promise<BroadcastSummary | null> {
    const advisory = await this.repository.findAdvisoryForResend(id);
    if (!advisory) return null;

    return this.deliverAdvisory({
      createdBy: responderId,
      title: advisory.title,
      messageBody: advisory.messageBody,
      targetBarangayIds: advisory.targetBarangayIds,
      targetHazards:
        advisory.targetHazards.length > 0
          ? advisory.targetHazards
          : advisory.targetHazard
            ? [advisory.targetHazard]
            : [],
      targetLandTypes: advisory.targetLandTypes,
    });
  }

  private async deliverAdvisory(input: {
    createdBy: string;
    title: string | null;
    messageBody: string;
    targetBarangayIds: string[];
    targetHazards: AdvisoryCreate['targetHazards'];
    targetLandTypes: AdvisoryCreate['targetLandTypes'];
  }): Promise<BroadcastSummary> {
    const sentAt = new Date();
    const { id, recipients } = await this.repository.createAdvisory({
      ...input,
      sentAt,
    });

    this.enqueueDeliveries(recipients, input.messageBody, sentAt);

    const summary = await this.repository.findAdvisorySummary(id);
    if (!summary) {
      throw new InternalServerErrorException(
        'The created advisory summary could not be loaded',
      );
    }
    return summary;
  }

  private enqueueDeliveries(
    recipients: BroadcastRecipient[],
    messageBody: string,
    sentAt: Date,
  ) {
    for (const recipient of recipients) {
      this.deliveryQueue.push(() =>
        this.deliverToRecipient(recipient, messageBody, sentAt),
      );
    }
    this.processDeliveryQueue();
  }

  private processDeliveryQueue() {
    while (
      this.activeDeliveries < MAX_CONCURRENT_DELIVERIES &&
      this.deliveryQueue.length > 0
    ) {
      const deliver = this.deliveryQueue.shift();
      if (!deliver) return;

      this.activeDeliveries += 1;
      void deliver()
        .catch((error: unknown) =>
          this.logger.error(
            'Broadcast delivery processing failed',
            error instanceof Error ? error.stack : String(error),
          ),
        )
        .finally(() => {
          this.activeDeliveries -= 1;
          this.processDeliveryQueue();
        });
    }
  }

  private async deliverToRecipient(
    recipient: BroadcastRecipient,
    messageBody: string,
    sentAt: Date,
  ) {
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
  }
}
