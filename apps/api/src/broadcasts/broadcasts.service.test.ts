import { Logger } from '@nestjs/common';
import type { AdvisoryCreate, BroadcastSummary } from '@repo/shared';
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
  targetBarangayIds: [],
  targetHazards: ['storm_surge'],
  targetLandTypes: ['coastal'],
};

describe('BroadcastsService.createAdvisory', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('queues deliveries and records each delivery outcome', async () => {
    const repository = {
      createAdvisory: vi.fn(),
      findAdvisoryForResend: vi.fn(),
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
        targetBarangayIds: [],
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
      findAdvisoryForResend: vi.fn(),
      updateDeliveryStatus: vi.fn().mockResolvedValue(undefined),
      findAdvisorySummary: vi.fn().mockResolvedValue({
        id: broadcastId,
        kind: 'advisory',
        title: input.title,
        messageBody: input.message,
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

  it('resends the saved message and target as a separate advisory', async () => {
    const repository = {
      createAdvisory: vi.fn().mockResolvedValue({
        id: broadcastId,
        recipients: [],
      }),
      findAdvisoryForResend: vi.fn().mockResolvedValue({
        title: 'Gale warning',
        messageBody: 'Stay clear of the shore.',
        targetBarangayIds: ['00000000-0000-4000-8000-000000000001'],
        targetHazards: ['storm_surge'],
        targetLandTypes: ['coastal'],
        targetHazard: null,
      }),
      updateDeliveryStatus: vi.fn(),
      findAdvisorySummary: vi.fn().mockResolvedValue({
        id: broadcastId,
        kind: 'advisory',
        title: 'Gale warning',
        messageBody: 'Stay clear of the shore.',
        sentAt: new Date('2026-10-29T08:30:00.000Z'),
        createdBy: { id: responderId, name: 'Maria Santos' },
        deliveries: { queued: 0, sent: 0, failed: 0, outside_window: 0 },
      } satisfies BroadcastSummary),
    };
    const channels = { send: vi.fn() };
    const service = new BroadcastsService(
      repository as unknown as BroadcastsRepository,
      channels as unknown as ChannelsService,
    );

    await service.resendAdvisory(broadcastId, responderId);

    expect(repository.findAdvisoryForResend).toHaveBeenCalledWith(broadcastId);
    expect(repository.createAdvisory).toHaveBeenCalledWith({
      createdBy: responderId,
      title: 'Gale warning',
      messageBody: 'Stay clear of the shore.',
      targetBarangayIds: ['00000000-0000-4000-8000-000000000001'],
      targetHazards: ['storm_surge'],
      targetLandTypes: ['coastal'],
      sentAt: expect.any(Date),
    });
    expect(repository.findAdvisorySummary).toHaveBeenCalledWith(broadcastId);
    expect(channels.send).not.toHaveBeenCalled();
  });
});
