import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import type {
  AdvisoryCreate,
  BroadcastDetail,
  BroadcastPage,
  BroadcastPageQuery,
  BroadcastSummary,
  PublicAdvisory,
  PublicAdvisoryPage,
  PublicAdvisoryPageQuery,
} from '@repo/shared';
import { ChannelsService } from '../channels/channels.service.js';
import { MESSAGING_WINDOW_MS } from '../channels/messenger.js';
import {
  BroadcastsRepository,
  type BroadcastRecipient,
} from './broadcasts.repository.js';

const MAX_CONCURRENT_DELIVERIES = 5;
const DELIVERY_RECOVERY_BATCH_SIZE = 100;

type MessengerRecipient = BroadcastRecipient & {
  channel: 'messenger';
  lastInboundAt: Date;
};

@Injectable()
export class BroadcastsService implements OnModuleInit {
  private readonly logger = new Logger(BroadcastsService.name);
  private readonly deliveryQueue: Array<() => Promise<void>> = [];
  private activeDeliveries = 0;

  constructor(
    private readonly repository: BroadcastsRepository,
    private readonly channels: ChannelsService,
  ) {}

  async onModuleInit(): Promise<void> {
    let afterDeliveryId: string | null = null;

    for (;;) {
      const queued = await this.repository.findQueuedDeliveries(
        afterDeliveryId,
        DELIVERY_RECOVERY_BATCH_SIZE,
      );
      if (queued.length === 0) return;

      afterDeliveryId = queued[queued.length - 1]!.deliveryId;
      const failedRecipients: BroadcastRecipient[] = [];

      for (const delivery of queued) {
        if (
          delivery.channel !== 'messenger' ||
          delivery.lastInboundAt === null
        ) {
          failedRecipients.push(delivery);
          continue;
        }

        this.queueDelivery(
          {
            ...delivery,
            channel: 'messenger',
            lastInboundAt: delivery.lastInboundAt,
          },
          delivery.messageBody,
          delivery.sentAt,
        );
      }

      await Promise.all(
        failedRecipients.map((recipient) =>
          this.repository.updateDeliveryStatus(
            recipient.deliveryId,
            'failed',
            null,
          ),
        ),
      );
      this.processDeliveryQueue();
    }
  }

  findRecentAdvisories(): Promise<BroadcastSummary[]> {
    return this.repository.findRecentAdvisories();
  }

  findBroadcastPage(query: BroadcastPageQuery): Promise<BroadcastPage> {
    return this.repository.findBroadcastPage(query);
  }

  findAdvisorySummary(id: string): Promise<BroadcastSummary | null> {
    return this.repository.findAdvisorySummary(id);
  }

  findBroadcastDetails(id: string): Promise<BroadcastDetail | null> {
    return this.repository.findBroadcastDetails(id);
  }

  findPublishedAdvisoryPage(
    query: PublicAdvisoryPageQuery,
  ): Promise<PublicAdvisoryPage> {
    return this.repository.findPublishedAdvisoryPage(query);
  }

  findPublishedAdvisory(id: string): Promise<PublicAdvisory | null> {
    return this.repository.findPublishedAdvisory(id);
  }

  /** Publishes or unpublishes an advisory; the record itself stays. */
  async setAdvisoryPublished(
    id: string,
    isPublished: boolean,
  ): Promise<BroadcastDetail> {
    const updated = await this.repository.setAdvisoryPublished(id, isPublished);
    const details = updated
      ? await this.repository.findBroadcastDetails(id)
      : null;
    if (!details) throw new NotFoundException('Broadcast not found');
    return details;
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
      isPublished: input.isPublished,
    });
  }

  private async deliverAdvisory(input: {
    createdBy: string;
    title: string | null;
    messageBody: string;
    targetBarangayIds: string[];
    targetHazards: AdvisoryCreate['targetHazards'];
    targetLandTypes: AdvisoryCreate['targetLandTypes'];
    isPublished: boolean;
  }): Promise<BroadcastSummary> {
    const sentAt = new Date();
    const { id, recipients } = await this.repository.createAdvisory({
      ...input,
      sentAt,
    });

    const sendableRecipients: MessengerRecipient[] = [];
    const failedRecipients: BroadcastRecipient[] = [];
    for (const recipient of recipients) {
      if (
        recipient.channel === 'messenger' &&
        recipient.lastInboundAt !== null
      ) {
        sendableRecipients.push({
          ...recipient,
          channel: 'messenger',
          lastInboundAt: recipient.lastInboundAt,
        });
      } else {
        failedRecipients.push(recipient);
      }
    }

    await Promise.all(
      failedRecipients.map((recipient) =>
        this.repository.updateDeliveryStatus(
          recipient.deliveryId,
          'failed',
          null,
        ),
      ),
    );
    this.enqueueDeliveries(sendableRecipients, input.messageBody, sentAt);

    const summary = await this.repository.findAdvisorySummary(id);
    if (!summary) {
      throw new InternalServerErrorException(
        'The created advisory summary could not be loaded',
      );
    }
    return summary;
  }

  private enqueueDeliveries(
    recipients: MessengerRecipient[],
    messageBody: string,
    sentAt: Date,
  ) {
    for (const recipient of recipients) {
      this.queueDelivery(recipient, messageBody, sentAt);
    }
    this.processDeliveryQueue();
  }

  private queueDelivery(
    recipient: MessengerRecipient,
    messageBody: string,
    sentAt: Date,
  ) {
    this.deliveryQueue.push(() =>
      this.deliverToRecipient(recipient, messageBody, sentAt),
    );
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
    recipient: MessengerRecipient,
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
