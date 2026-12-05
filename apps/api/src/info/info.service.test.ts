import { officeInfo } from '@repo/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InfoRepository } from './info.repository.js';
import { InfoService } from './info.service.js';

vi.mock('../config/env.js', () => ({
  env: { WEB_URL: 'http://localhost:5173' },
}));

const officeEntry = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Where is the office and when is it open?',
  body: 'The office is at the Municipal Hall and open every day.',
  language: 'eng' as const,
};

const staffEntry = {
  id: '00000000-0000-4000-8000-000000000002',
  title: 'Who are the staff at MDRRMO?',
  body: `${officeInfo.name}'s staff, by role — ${officeInfo.staff}. Office phone: ${officeInfo.phone}.`,
  language: 'eng' as const,
};

const goBagEntry = {
  id: '00000000-0000-4000-8000-000000000003',
  title: 'Ano ang dapat sulod sang go-bag?',
  body: 'Tubig, pagkaon, flashlight, radyo, bulong, kopya sang ID kag mga dokumento.',
  language: 'hil' as const,
};

const entries = [officeEntry, staffEntry, goBagEntry];

/** Mirrors the seeded entries, so fallback tests cover the real titles. */
const seededEntries = [
  {
    title: 'Where is the office and when is it open?',
    body: `${officeInfo.name} is at ${officeInfo.address}. ${officeInfo.hours}`,
  },
  {
    title: 'Who are the staff at MDRRMO?',
    body: `${officeInfo.name}'s staff, by role — ${officeInfo.staff}. Office phone: ${officeInfo.phone}.`,
  },
  {
    title: 'Ano ang dapat sulod sang go-bag?',
    body: 'Tubig para sa 3 ka adlaw, pagkaon nga indi madali madulot, flashlight, radyo, bulong, kopya sang ID kag mga dokumento, kag ekstra nga bayo.',
  },
  {
    title: 'Paano malalaman ang status ng report ko?',
    body: 'Pagkatapos mag-report, makakatanggap ka ng link. Buksan ito para makita kung pending, validated, dispatched o resolved na ang report mo. Hindi kailangang mag-login.',
  },
  {
    title: 'Ano ang i-report sa MIGO?',
    body: 'Sunog, baha, aksidente, guho, linog, kag sin-o man nga nagakinahanglan medikal nga bulig. Kon delikado gid, tawagi man ang hotline.',
  },
];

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
        id: '00000000-0000-4000-8000-000000000004',
        title: 'Go-bag contents',
        body: 'Water, food and a flashlight for three days.',
        language: 'eng',
      },
      {
        id: '00000000-0000-4000-8000-000000000005',
        title: 'Evacuation centers',
        body: 'Bring your go-bag to the barangay hall.',
        language: 'eng',
      },
    ]);

    const answer = await info.answer('What goes in my go-bag?');

    expect(answer).toContain('Water');
  });

  it.each([
    'Where is the nearest evacuation center?',
    'Is the bridge in Tigbauan open?',
    'How does MIGO work?',
    'Does MDRRMO give relief goods?',
    'What should I do if I hit my head?',
    'Paano mag-apply ng scholarship?',
    'Ano ang gagawin kapag may bagyo?',
  ])('falls back instead of guessing for "%s"', async (question) => {
    repository.findActiveKnowledgeEntries.mockResolvedValue(seededEntries);

    const answer = await info.answer(question);

    expect(answer).toContain("I don't have an answer for that yet");
    expect(answer).toContain('911');
    expect(answer).toContain('http://localhost:5173/faq');
  });

  it('answers whether the office is open from second-person wording', async () => {
    const answer = await info.answer('Are you open today?');

    expect(answer).toContain(officeInfo.address);
    expect(answer).toContain(officeInfo.hours);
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
