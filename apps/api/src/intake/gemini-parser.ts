import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { Injectable, Logger } from '@nestjs/common';
import { type ParsedReport, parsedReportSchema } from '@repo/shared';
import { generateText, Output } from 'ai';
import { env } from '../config/env.js';
import { BarangayService } from '../geo/barangay.service.js';
import { IntakeService } from './intake.service.js';
import type { ReportParser } from './parser.js';

/** How long a resident waits for parsing before the guided form starts. */
export const PARSE_TIMEOUT_MS = 10_000;

/** Classifies a resident's message with Gemini (TRD: Flash tier). */
@Injectable()
export class GeminiParser implements ReportParser {
  private readonly logger = new Logger(GeminiParser.name);
  private readonly model = createGoogleGenerativeAI({
    apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
  })(env.GEMINI_MODEL);

  constructor(
    private readonly intake: IntakeService,
    private readonly barangays: BarangayService,
  ) {}

  async parse(text: string): Promise<ParsedReport | null> {
    try {
      const { output } = await generateText({
        model: this.model,
        system: await this.instructions(),
        prompt: text,
        output: Output.object({ schema: parsedReportSchema }),
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(PARSE_TIMEOUT_MS),
      });
      return output;
    } catch (error) {
      this.logger.warn(`Parsing failed: ${String(error)}`);
      return null;
    }
  }

  private async instructions() {
    const [types, barangays] = await Promise.all([
      this.intake.incidentTypes(),
      this.barangays.list(),
    ]);
    return `You extract incident reports sent by residents of Miagao, Iloilo, Philippines to the MDRRMO. Messages may be in English, Tagalog, Hiligaynon, Kinaray-a or a mix.

For every field, return the value the message states or clearly implies, or null when it doesn't say, with a confidence from 0 to 1 that the value is right. A null value whose absence is certain still gets a high confidence.

- incidentType: one of these codes, or null: ${types.map((t) => `${t.code} (${t.name})`).join(', ')}
- severity: low, moderate, high or critical, judged from danger to life and property.
- barangay: one of these names exactly as written, or null: ${barangays.map((b) => b.name).join(', ')}
- locationText: the street, landmark or place as the resident wrote it, or null.
- incidentAt: when it happened, as an ISO 8601 UTC datetime ending in Z. The current time is ${new Date().toISOString()} and residents are in Asia/Manila (UTC+8). Null if not said.
- isProxy: true when the sender reports for someone else, false when it happened to them.
- victims: one entry per hurt person with sex (male, female or null), ageMin and ageMax in years (equal for an exact age; a child or "bata" is 0 to 17, an adult 18 to 59, a senior, "lolo" or "lola" 60 with ageMax null; null when unknown) and medicalCondition (their injury, briefly in English, or null). [] when the message says no one is hurt; null when it doesn't say. Never include names.`;
  }
}
