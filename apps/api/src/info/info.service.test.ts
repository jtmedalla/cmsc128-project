import { officeInfo } from '@repo/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfoRepository } from './info.repository.js';
import { InfoService } from './info.service.js';

vi.mock('../config/env.js', () => ({
  env: { WEB_URL: 'http://localhost:5173' },
}));

const officeEntry = {
  title: 'Office hours and location',
  body: 'The office is at the Municipal Hall and open every day.',
};

const staffEntry = {
  title: 'Staff roles and contacts',
  body: 'Head: MDRRM Officer · Operations · Admin. Office phone: (033) 315-0000.',
};

const goBagEntry = {
  title: 'Ano ang dapat sulod sang go-bag?',
  body: 'Tubig, pagkaon, flashlight, radyo, bulong, kopya sang ID kag mga dokumento.',
};

const entries = [officeEntry, staffEntry, goBagEntry];

describe('InfoService.answer', () => {
  const repository = {
    findHotlines: vi.fn(),
    findActiveKnowledgeEntries: vi.fn(),
  };
  const info = new InfoService(repository as unknown as InfoRepository);

  beforeEach(() => {
    vi.resetAllMocks();
    repository.findHotlines.mockResolvedValue([]);
    repository.findActiveKnowledgeEntries.mockResolvedValue([]);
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

  it('answers from a matching knowledge-base entry', async () => {
    repository.findActiveKnowledgeEntries.mockResolvedValue(entries);

    const answer = await info.answer('What should be in my go-bag?');

    expect(answer).toContain('Tubig');
    expect(answer).toContain('flashlight');
  });

  it('answers office questions from the entry, not the code', async () => {
    repository.findActiveKnowledgeEntries.mockResolvedValue(entries);

    const answer = await info.answer('Where is the office?');

    expect(answer).toBe(officeEntry.body);
  });

  it('answers a staff question from the staff entry', async () => {
    repository.findActiveKnowledgeEntries.mockResolvedValue(entries);

    const answer = await info.answer('Who are the staff?');

    expect(answer).toBe(staffEntry.body);
  });

  it('matches a Hiligaynon question through its synonyms', async () => {
    repository.findActiveKnowledgeEntries.mockResolvedValue(entries);

    const answer = await info.answer('Sin-o ang mga kawani sa MDRRMO?');

    expect(answer).toBe(staffEntry.body);
  });

  it('prefers the entry whose title names the topic', async () => {
    repository.findActiveKnowledgeEntries.mockResolvedValue([
      {
        title: 'Go-bag contents',
        body: 'Water, food and a flashlight for three days.',
      },
      {
        title: 'Evacuation centers',
        body: 'Bring your go-bag to the barangay hall.',
      },
    ]);

    const answer = await info.answer('What goes in my go-bag?');

    expect(answer).toContain('Water');
  });

  it('falls back when the knowledge base fails', async () => {
    repository.findActiveKnowledgeEntries.mockRejectedValue(
      new Error('db down'),
    );

    const answer = await info.answer('Do you have a rescue dog?');

    expect(answer).toContain('911');
    expect(answer).toContain('http://localhost:5173/faq');
  });

  it('points a question it cannot answer to the hotline and FAQ', async () => {
    const answer = await info.answer('Do you have a rescue dog?');

    expect(answer).toContain('911');
    expect(answer).toContain('http://localhost:5173/faq');
  });
});
