import { generateText } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import type { BarangayService } from '../geo/barangay.service.js';
import { GeminiParser } from './gemini-parser.js';
import type { IntakeService } from './intake.service.js';

vi.mock('../config/env.js', () => ({
  env: { GOOGLE_GENERATIVE_AI_API_KEY: 'key', GEMINI_MODEL: 'gemini' },
}));
vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  generateText: vi.fn(),
}));

describe('GeminiParser', () => {
  const parser = new GeminiParser(
    { incidentTypes: () => Promise.resolve([]) } as unknown as IntakeService,
    { list: () => Promise.resolve([]) } as unknown as BarangayService,
  );

  it('returns null when the model call fails or times out', async () => {
    vi.mocked(generateText).mockRejectedValue(new Error('timeout'));
    await expect(parser.parse('may sunog')).resolves.toBeNull();
  });
});
