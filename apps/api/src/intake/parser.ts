import { Injectable } from '@nestjs/common';
import type { ParsedReport } from '@repo/shared';

export const REPORT_PARSER = Symbol('REPORT_PARSER');

/**
 * Parsed fields at or above this confidence are saved to the report; chat
 * asks for the rest as follow-up questions.
 */
export const ACCEPT_CONFIDENCE = 0.7;

/** Extracts report fields from a resident's free-form message. */
export interface ReportParser {
  /** Null when parsing fails, times out or is unavailable. */
  parse(text: string): Promise<ParsedReport | null>;
}

/**
 * Used when no Gemini key is set. Parsing is always unavailable, so intake
 * falls back to the guided form.
 */
@Injectable()
export class UnavailableParser implements ReportParser {
  parse(): Promise<ParsedReport | null> {
    return Promise.resolve(null);
  }
}
