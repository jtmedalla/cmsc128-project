import { officeInfo } from '@repo/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfoRepository } from './info.repository.js';
import { InfoService } from './info.service.js';

vi.mock('../config/env.js', () => ({
  env: { WEB_URL: 'http://localhost:5173' },
}));

describe('InfoService.answer', () => {
  const repository = { findHotlines: vi.fn() };
  const info = new InfoService(repository as unknown as InfoRepository);

  beforeEach(() => {
    vi.resetAllMocks();
    repository.findHotlines.mockResolvedValue([]);
  });

  it('answers a contact question with 911 and the public hotlines', async () => {
    repository.findHotlines.mockResolvedValue([
      { name: 'BFP', contactNumber: '(033) 000-0101' },
    ]);

    const answer = await info.answer('What is your hotline?');

    expect(answer).toContain('911');
    expect(answer).toContain('BFP: (033) 000-0101');
  });

  it('still gives 911 when the hotline list fails', async () => {
    repository.findHotlines.mockRejectedValue(new Error('db down'));

    const answer = await info.answer('number please');

    expect(answer).toContain('911');
    expect(answer).not.toContain('BFP');
  });

  it.each([
    'Give me the hotlines',
    'What are your numbers?',
    'I need your contacts',
    'What are your phones?',
  ])('matches the plural in "%s"', async (question) => {
    repository.findHotlines.mockResolvedValue([
      { name: 'BFP', contactNumber: '(033) 000-0101' },
    ]);

    const answer = await info.answer(question);

    expect(answer).toContain('BFP: (033) 000-0101');
  });

  it('matches an -es plural', async () => {
    const answer = await info.answer('What are your addresses?');

    expect(answer).toContain(officeInfo.address);
  });

  it('answers where the office is and when it is open', async () => {
    const answer = await info.answer('Saan ang opisina ninyo?');

    expect(answer).toContain(officeInfo.address);
    expect(answer).toContain(officeInfo.hours);
  });

  it('points a question it cannot answer to the hotline and FAQ', async () => {
    const answer = await info.answer('Do you have a rescue dog?');

    expect(answer).toContain('911');
    expect(answer).toContain('http://localhost:5173/faq');
  });
});
