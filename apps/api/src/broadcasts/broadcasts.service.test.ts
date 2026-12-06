import { Logger, NotFoundException } from '@nestjs/common';
import type {
  AdvisoryCreate,
  BroadcastDetail,
  BroadcastSummary,
} from '@repo/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelsService } from '../channels/channels.service.js';
import type { BroadcastRecipient } from './broadcasts.repository.js';
import type { BroadcastsRepository } from './broadcasts.repository.js';
import { BroadcastsService } from './broadcasts.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const broadcastId = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
const responderId = 'responder-1';
const input: AdvisoryCreate = {
  title: 'Gale warning',
  message: 'Stay clear of the shore.',
  targetBarangayIds: ['2f8c7e21-5d4a-4b79-9f31-c0a6e2d71548'],
  targetHazards: ['storm_surge'],
  targetLandTypes: ['coastal'],
  isPublished: true,
};

describe('BroadcastsService.createAdvisory', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resumes persisted queued deliveries when the service starts', async () => {
    const sentAt = new Date();
    const repository = {
      findQueuedDeliveries: vi
        .fn()
        .mockResolvedValueOnce([
          {
            deliveryId: 'delivery-recovered',
            residentId: 'resident-recovered',
            channel: 'messenger',
            lastInboundAt: sentAt,
            messageBody: input.message,
            sentAt,
          },
          {
            deliveryId: 'delivery-unreachable',
            residentId: 'resident-unreachable',
            channel: 'messenger',
            lastInboundAt: null,
            messageBody: input.message,
            sentAt,
          },
        ])
        .mockResolvedValueOnce([]),
      updateDeliveryStatus: vi.fn().mockResolvedValue(undefined),
    };
    const channels = {
      send: vi.fn().mockResolvedValue('message-recovered'),
    };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      channels as unknown as ChannelsService,
    );

    await service.onModuleInit();

    await vi.waitFor(() =>
      expect(repository.updateDeliveryStatus).toHaveBeenCalledTimes(2),
    );
    expect(repository.findQueuedDeliveries).toHaveBeenNthCalledWith(
      1,
      null,
      100,
    );
    expect(repository.findQueuedDeliveries).toHaveBeenNthCalledWith(
      2,
      'delivery-unreachable',
      100,
    );
    expect(channels.send).toHaveBeenCalledWith(
      'resident-recovered',
      'messenger',
      input.message,
    );
    expect(repository.updateDeliveryStatus.mock.calls).toEqual(
      expect.arrayContaining([
        ['delivery-recovered', 'sent', sentAt],
        ['delivery-unreachable', 'failed', null],
      ]),
    );
  });

  it('queues deliveries and records each delivery outcome', async () => {
    const repository = {
      createAdvisory: vi.fn(),
      updateDeliveryStatus: vi.fn().mockResolvedValue(undefined),
      findAdvisorySummary: vi.fn(),
    };
    const channels = {
      send: vi.fn(async (residentId: string) => {
        if (residentId === 'resident-failed') {
          throw new Error('Messenger rejected the send');
        }
        return 'message-1';
      }),
    };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      channels as unknown as ChannelsService,
    );
    const summary: BroadcastSummary = {
      id: broadcastId,
      kind: 'advisory',
      title: 'Gale warning',
      messageBody: 'Stay clear of the shore.',
      isPublished: true,
      sentAt: new Date('2026-10-29T08:30:00.000Z'),
      createdBy: { id: responderId, name: 'Maria Santos' },
      deliveries: { queued: 4, sent: 0, failed: 0, outside_window: 0 },
    };
    repository.createAdvisory.mockImplementation(
      async ({ sentAt }: { sentAt: Date }) => {
        const hour = 60 * 60 * 1000;
        const recipient = (
          suffix: string,
          lastInboundAt: Date,
        ): BroadcastRecipient => ({
          deliveryId: `delivery-${suffix}`,
          residentId: `resident-${suffix}`,
          channel: 'messenger',
          lastInboundAt,
        });
        return {
          id: broadcastId,
          recipients: [
            recipient('sent', new Date(sentAt.getTime() - 24 * hour + 1)),
            recipient('failed', new Date(sentAt.getTime() - 1 * hour)),
            recipient('boundary', new Date(sentAt.getTime() - 24 * hour)),
            recipient('outside', new Date(sentAt.getTime() - 24 * hour - 1)),
          ],
        };
      },
    );
    repository.findAdvisorySummary.mockResolvedValue(summary);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    await expect(service.createAdvisory(input, responderId)).resolves.toBe(
      summary,
    );
    expect(channels.send).toHaveBeenCalledTimes(2);
    await vi.waitFor(() =>
      expect(repository.updateDeliveryStatus).toHaveBeenCalledTimes(4),
    );

    expect(repository.createAdvisory).toHaveBeenCalledWith(
      expect.objectContaining({
        createdBy: responderId,
        title: input.title,
        messageBody: input.message,
        targetBarangayIds: input.targetBarangayIds,
        targetHazards: input.targetHazards,
        targetLandTypes: input.targetLandTypes,
      }),
    );
    expect(channels.send).toHaveBeenCalledWith(
      'resident-sent',
      'messenger',
      input.message,
    );
    expect(repository.updateDeliveryStatus.mock.calls).toEqual(
      expect.arrayContaining([
        ['delivery-sent', 'sent', expect.any(Date)],
        ['delivery-failed', 'failed', null],
        ['delivery-boundary', 'outside_window', null],
        ['delivery-outside', 'outside_window', null],
      ]),
    );
    expect(repository.findAdvisorySummary).toHaveBeenCalledWith(broadcastId);
  });

  it('marks opted-in residents without a Messenger identity as failed', async () => {
    const repository = {
      createAdvisory: vi.fn().mockResolvedValue({
        id: broadcastId,
        recipients: [
          {
            deliveryId: 'delivery-no-messenger',
            residentId: 'resident-no-messenger',
            channel: 'messenger',
            lastInboundAt: null,
          } satisfies BroadcastRecipient,
        ],
      }),
      updateDeliveryStatus: vi.fn().mockResolvedValue(undefined),
      findAdvisorySummary: vi.fn().mockResolvedValue({
        id: broadcastId,
        kind: 'advisory',
        title: input.title,
        messageBody: input.message,
        isPublished: true,
        sentAt: new Date(),
        createdBy: { id: responderId, name: 'Maria Santos' },
        deliveries: { queued: 0, sent: 0, failed: 1, outside_window: 0 },
      } satisfies BroadcastSummary),
    };
    const channels = { send: vi.fn() };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      channels as unknown as ChannelsService,
    );

    await service.createAdvisory(input, responderId);

    await vi.waitFor(() =>
      expect(repository.updateDeliveryStatus).toHaveBeenCalledWith(
        'delivery-no-messenger',
        'failed',
        null,
      ),
    );
    expect(channels.send).not.toHaveBeenCalled();
  });

  it('limits concurrent sends and returns before queued sends finish', async () => {
    const recipientCount = 8;
    const recipients: BroadcastRecipient[] = Array.from(
      { length: recipientCount },
      (_, index) => ({
        deliveryId: `delivery-${index}`,
        residentId: `resident-${index}`,
        channel: 'messenger',
        lastInboundAt: new Date(),
      }),
    );
    const repository = {
      createAdvisory: vi.fn().mockResolvedValue({
        id: broadcastId,
        recipients,
      }),
      updateDeliveryStatus: vi.fn().mockResolvedValue(undefined),
      findAdvisorySummary: vi.fn().mockResolvedValue({
        id: broadcastId,
        kind: 'advisory',
        title: input.title,
        messageBody: input.message,
        isPublished: true,
        sentAt: new Date(),
        createdBy: { id: responderId, name: 'Maria Santos' },
        deliveries: {
          queued: recipientCount,
          sent: 0,
          failed: 0,
          outside_window: 0,
        },
      } satisfies BroadcastSummary),
    };
    let activeSends = 0;
    let maxActiveSends = 0;
    const pendingSends: Array<() => void> = [];
    const channels = {
      send: vi.fn(
        () =>
          new Promise<string>((resolve) => {
            activeSends += 1;
            maxActiveSends = Math.max(maxActiveSends, activeSends);
            pendingSends.push(() => {
              activeSends -= 1;
              resolve('message-1');
            });
          }),
      ),
    };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      channels as unknown as ChannelsService,
    );

    await service.createAdvisory(input, responderId);

    expect(channels.send).toHaveBeenCalledTimes(5);
    expect(repository.updateDeliveryStatus).not.toHaveBeenCalled();
    expect(maxActiveSends).toBe(5);

    let completed = 0;
    while (completed < recipientCount) {
      const batch = pendingSends.splice(0);
      completed += batch.length;
      batch.forEach((resolve) => resolve());
      if (completed < recipientCount) {
        await vi.waitFor(() =>
          expect(channels.send).toHaveBeenCalledTimes(
            Math.min(completed + 5, recipientCount),
          ),
        );
      }
    }

    await vi.waitFor(() =>
      expect(repository.updateDeliveryStatus).toHaveBeenCalledTimes(
        recipientCount,
      ),
    );
    expect(maxActiveSends).toBe(5);
  });
});

describe('BroadcastsService.setAdvisoryPublished', () => {
  const details: BroadcastDetail = {
    id: broadcastId,
    kind: 'advisory',
    title: 'Gale warning',
    messageBody: 'Stay clear of the shore.',
    isPublished: false,
    sentAt: new Date('2026-10-29T08:30:00.000Z'),
    createdBy: { id: responderId, name: 'Maria Santos' },
    target: { barangays: [], hazards: [], landTypes: [] },
    deliveries: [],
    deliveryCounts: { queued: 0, sent: 0, failed: 0, outside_window: 0 },
  };

  it('returns the advisory after changing its publish flag', async () => {
    const repository = {
      setAdvisoryPublished: vi.fn().mockResolvedValue(true),
      findBroadcastDetails: vi.fn().mockResolvedValue(details),
    };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      {} as ChannelsService,
    );

    await expect(
      service.setAdvisoryPublished(broadcastId, false),
    ).resolves.toBe(details);
    expect(repository.setAdvisoryPublished).toHaveBeenCalledWith(
      broadcastId,
      false,
    );
  });

  it('throws when the record is not a sent advisory', async () => {
    const repository = {
      setAdvisoryPublished: vi.fn().mockResolvedValue(false),
      findBroadcastDetails: vi.fn(),
    };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      {} as ChannelsService,
    );

    await expect(
      service.setAdvisoryPublished(broadcastId, true),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.findBroadcastDetails).not.toHaveBeenCalled();
  });
});
