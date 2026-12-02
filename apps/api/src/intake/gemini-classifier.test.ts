import type { ParsedReport } from '@repo/shared';
import { generateText } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import type { BarangayService } from '../geo/barangay.service.js';
import { GeminiClassifier } from './gemini-classifier.js';
import type { IntakeService } from './intake.service.js';

vi.mock('../config/env.js', () => ({
  env: { GOOGLE_GENERATIVE_AI_API_KEY: 'key', GEMINI_MODEL: 'gemini' },
}));
vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  generateText: vi.fn(),
}));

const fields: ParsedReport = {
  incidentType: { value: null, confidence: 1 },
  severity: { value: null, confidence: 1 },
  barangay: { value: null, confidence: 1 },
  locationText: { value: null, confidence: 1 },
  incidentAt: { value: null, confidence: 1 },
  isProxy: { value: null, confidence: 1 },
  victims: { value: null, confidence: 1 },
};

/** generateText's result is much larger than the output a test needs. */
const result = (output: unknown) =>
  ({ output }) as Awaited<ReturnType<typeof generateText>>;

describe('GeminiClassifier', () => {
  const classifier = new GeminiClassifier(
    { incidentTypes: () => Promise.resolve([]) } as unknown as IntakeService,
    { list: () => Promise.resolve([]) } as unknown as BarangayService,
  );

  it('returns null when the model call fails or times out', async () => {
    vi.mocked(generateText).mockRejectedValue(new Error('timeout'));
    await expect(classifier.classify('may sunog')).resolves.toBeNull();
  });

  it('returns the intent apart from the report fields', async () => {
    const intent = { value: 'question', confidence: 0.9 };
    vi.mocked(generateText).mockResolvedValue(result({ intent, ...fields }));

    await expect(classifier.classify('Saan ang opisina?')).resolves.toEqual({
      intent,
      fields,
    });
  });

  it('asks the model to choose incident when a message is unclear', async () => {
    vi.mocked(generateText).mockResolvedValue(
      result({ intent: { value: 'incident', confidence: 0.9 }, ...fields }),
    );

    await classifier.classify('may sunog');

    const [{ system }] = vi.mocked(generateText).mock.calls[0]!;
    expect(system).toContain('"question"');
    expect(system).toContain('choose incident');
  });
});
