import { Injectable, Logger } from '@nestjs/common';
import { type Hotline, officeInfo } from '@repo/shared';
import { env } from '../config/env.js';
import { InfoRepository } from './info.repository.js';

/** Always first, as on `/info/hotlines`, even when the agency list fails. */
export const NATIONAL_HOTLINE: Hotline = {
  name: 'National emergency',
  contactNumber: '911',
};

/** Words that ask for a number to call. */
const CONTACT_WORDS = [
  'hotline',
  'contact',
  'number',
  'call',
  'phone',
  'telepono',
  'tawag',
  'numero',
  'kontak',
  'cellphone',
  'mobile',
];

/** Words that ask where the office is or when it is open. */
const OFFICE_WORDS = [
  'office',
  'opisina',
  'address',
  'location',
  'located',
  'where',
  'saan',
  'nasaan',
  'diin',
  'open',
  'hours',
  'oras',
  'bukas',
  'abli',
  'close',
  'closed',
];

/** Matches a keyword as a whole word or its plural, so "where" isn't "somewhere". */
function mentions(text: string, words: string[]) {
  return words.some((word) => new RegExp(`\\b${word}(?:es|s)?\\b`).test(text));
}

@Injectable()
export class InfoService {
  private readonly logger = new Logger(InfoService.name);

  constructor(private readonly repository: InfoRepository) {}

  /** Public, active agencies with a number, by name. */
  hotlines(): Promise<Hotline[]> {
    return this.repository.findHotlines();
  }

  /**
   * Answers a resident's question about MDRRMO from what the info pages show:
   * the office details and the public hotlines. Anything else points to the
   * hotline and `/faq` instead of guessing (FR16).
   */
  async answer(question: string): Promise<string> {
    const text = question.toLowerCase();
    const emergency = NATIONAL_HOTLINE.contactNumber;
    if (mentions(text, CONTACT_WORDS)) {
      return [
        `For emergencies, call ${emergency}.`,
        ...(await this.hotlineLines()),
        `For office matters, ${officeInfo.name} is at ${officeInfo.address}.`,
      ].join('\n');
    }
    if (mentions(text, OFFICE_WORDS)) {
      return `${officeInfo.name} is at ${officeInfo.address}. ${officeInfo.hours} For emergencies, call ${emergency}.`;
    }
    return `I don't have an answer for that yet. For emergencies, call ${emergency}, or check ${new URL('/faq', env.WEB_URL).toString()}.`;
  }

  /** The public agencies' numbers, or none when the list can't be read. */
  private async hotlineLines(): Promise<string[]> {
    try {
      return (await this.hotlines()).map(
        (hotline) => `${hotline.name}: ${hotline.contactNumber}`,
      );
    } catch (error) {
      this.logger.warn(`Reading hotlines failed: ${String(error)}`);
      return [];
    }
  }
}
