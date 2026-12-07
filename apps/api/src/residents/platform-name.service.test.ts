import { Logger } from '@nestjs/common';
import type { Thread } from 'chat';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelsService } from '../channels/channels.service.js';
import { PlatformNameService } from './platform-name.service.js';
import type { ReportsService } from '../triage/reports.service.js';
import type { ResidentsService } from './residents.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

describe('PlatformNameService', () => {
  const channels = { onMessage: vi.fn(), senderName: vi.fn() };
  const residents = { fillName: vi.fn() };
  const reports = { publishResidentChanged: vi.fn() };
  const service = new PlatformNameService(
    channels as unknown as ChannelsService,
    residents as unknown as ResidentsService,
    reports as unknown as ReportsService,
  );
  const thread = { id: 'messenger:psid-1' } as unknown as Thread;

  afterEach(() => vi.resetAllMocks());

  /** Runs the registered handler for a message, then lets the lookup finish. */
  const receive = async (firstContact: boolean) => {
    service.onModuleInit();
    const [handler] = channels.onMessage.mock.calls[0]!;
    await handler(
      thread,
      {},
      { messageId: 'm1', residentId: 'r1', firstContact },
    );
    await new Promise((resolve) => setImmediate(resolve));
  };

  it('names a new resident after their platform name', async () => {
    channels.senderName.mockResolvedValue('Juan Dela Cruz');
    residents.fillName.mockResolvedValue(true);
    await receive(true);
    expect(channels.senderName).toHaveBeenCalledWith(thread);
    expect(residents.fillName).toHaveBeenCalledWith('r1', 'Juan Dela Cruz');
    // The first report may already be in the feed, unnamed.
    expect(reports.publishResidentChanged).toHaveBeenCalledWith('r1');
  });

  it('leaves the feed alone when the resident already had a name', async () => {
    channels.senderName.mockResolvedValue('Juan Dela Cruz');
    residents.fillName.mockResolvedValue(false);
    await receive(true);
    expect(reports.publishResidentChanged).not.toHaveBeenCalled();
  });

  it('looks up no name for a resident it already knows', async () => {
    await receive(false);
    expect(channels.senderName).not.toHaveBeenCalled();
  });

  it('saves nothing when the platform has no name', async () => {
    channels.senderName.mockResolvedValue(null);
    await receive(true);
    expect(residents.fillName).not.toHaveBeenCalled();
  });

  it('logs a failed save instead of throwing', async () => {
    const log = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    channels.senderName.mockResolvedValue('Juan');
    residents.fillName.mockRejectedValue(new Error('db down'));
    await expect(service.fill(thread, 'r1')).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});
