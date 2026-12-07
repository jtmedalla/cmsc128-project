import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelsService } from '../channels/channels.service.js';
import {
  PrivacyNoticeService,
  privacyNotice,
} from './privacy-notice.service.js';
import type { ResidentsRepository } from './residents.repository.js';

vi.mock('../config/env.js', () => ({
  env: { WEB_URL: 'https://migo.example' },
}));

describe('PrivacyNoticeService', () => {
  const channels = { send: vi.fn() };
  const repository = {
    claimPrivacyNotice: vi.fn(),
    clearPrivacyNotice: vi.fn(),
  };
  const service = new PrivacyNoticeService(
    channels as unknown as ChannelsService,
    repository as unknown as ResidentsRepository,
  );

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    repository.clearPrivacyNotice.mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('sends the notice with the privacy page to a resident who has not seen it', async () => {
    repository.claimPrivacyNotice.mockResolvedValue(true);
    await service.show('r1', 'messenger');
    expect(channels.send).toHaveBeenCalledWith(
      'r1',
      'messenger',
      privacyNotice(),
    );
    expect(privacyNotice()).toContain('https://migo.example/privacy');
  });

  it('sends nothing to a resident who has seen it', async () => {
    repository.claimPrivacyNotice.mockResolvedValue(false);
    await service.show('r1', 'messenger');
    expect(channels.send).not.toHaveBeenCalled();
  });

  it('clears the record when the notice fails to send, so it is tried again', async () => {
    repository.claimPrivacyNotice.mockResolvedValue(true);
    channels.send.mockRejectedValue(new Error('Graph API down'));
    await expect(service.show('r1', 'messenger')).resolves.toBeUndefined();
    expect(repository.clearPrivacyNotice).toHaveBeenCalledWith('r1');
  });

  it('does not throw when recording fails', async () => {
    repository.claimPrivacyNotice.mockRejectedValue(new Error('db down'));
    await expect(service.show('r1', 'messenger')).resolves.toBeUndefined();
    expect(channels.send).not.toHaveBeenCalled();
  });
});
