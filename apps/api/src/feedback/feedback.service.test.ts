import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMERGENCY_LINE } from '../info/info.service.js';
import type { FeedbackRepository } from './feedback.repository.js';
import { CONFIRMED_REPLY, FeedbackService } from './feedback.service.js';

vi.mock('../config/env.js', () => ({
  env: { WEB_URL: 'https://migo.example' },
}));

const link = {
  status: 'pending' as const,
  trackingToken: 'tok_123',
  incidentType: 'Fire',
};

describe('FeedbackService', () => {
  const repository = {
    findStatusByToken: vi.fn(),
    findReportLink: vi.fn(),
  };
  const service = new FeedbackService(
    repository as unknown as FeedbackRepository,
  );

  afterEach(() => vi.resetAllMocks());

  describe('confirmReport', () => {
    it('carries the status link and the hotline', async () => {
      repository.findReportLink.mockResolvedValue(link);

      expect(await service.confirmReport('report-1')).toBe(
        [
          CONFIRMED_REPLY,
          'Track it here: https://migo.example/status/tok_123',
          EMERGENCY_LINE,
        ].join('\n'),
      );
      expect(repository.findReportLink).toHaveBeenCalledWith('report-1');
    });
  });
});
