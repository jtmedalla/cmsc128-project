import { Injectable, Logger } from '@nestjs/common';
import { type Hotline, officeInfo } from '@repo/shared';
import { env } from '../config/env.js';
import { InfoRepository, type KnowledgeAnswer } from './info.repository.js';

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
  'hour',
  'oras',
  'bukas',
  'abli',
  'close',
  'closed',
];

/** Words that ask who works at the office. */
const STAFF_WORDS = [
  'staff',
  'kawani',
  'tauhan',
  'empleyado',
  'employee',
  'role',
  'tungkulin',
  'head',
  'officer',
  'work',
];

/**
 * Words residents use for the same thing in English, Tagalog and Hiligaynon,
 * so a question meets a knowledge-base entry whichever language it uses.
 */
const SYNONYM_GROUPS = [CONTACT_WORDS, OFFICE_WORDS, STAFF_WORDS];

/** Words too common to say what a question is about. */
const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'am',
  'do',
  'does',
  'did',
  'can',
  'could',
  'will',
  'would',
  'should',
  'may',
  'might',
  'must',
  'i',
  'me',
  'my',
  'you',
  'your',
  'yours',
  'we',
  'our',
  'us',
  'he',
  'him',
  'his',
  'she',
  'her',
  'it',
  'its',
  'they',
  'them',
  'their',
  'what',
  'which',
  'who',
  'whom',
  'whose',
  'when',
  'why',
  'how',
  'this',
  'that',
  'these',
  'those',
  'there',
  'here',
  'one',
  'some',
  'any',
  'all',
  'and',
  'or',
  'but',
  'if',
  'then',
  'so',
  'of',
  'to',
  'in',
  'on',
  'at',
  'for',
  'with',
  'from',
  'by',
  'about',
  'as',
  'into',
  'over',
  'after',
  'before',
  'between',
  'up',
  'down',
  'out',
  'off',
  'again',
  'further',
  'once',
  'please',
  'po',
  'paki',
  'pakiusap',
  'ang',
  'ng',
  'mga',
  'sa',
  'sang',
  'kag',
  'ka',
  'ko',
  'mo',
  'ninyo',
  'namin',
  'inyo',
  'kami',
  'tayo',
  'ako',
  'ikaw',
  'siya',
  'sila',
  'si',
  'ni',
  'kay',
  'para',
  'at',
  'o',
  'din',
  'rin',
  'ba',
  'man',
  'lang',
  'lamang',
  'naman',
  'yung',
  'iyan',
  'ito',
  'iyon',
  'may',
  'meron',
  'na',
  'pa',
  'gid',
  'muna',
  'talaga',
  's',
  't',
  're',
  've',
  'll',
  'm',
  'd',
]);

/** Matches a keyword as a whole word or its plural, so "where" isn't "somewhere". */
function mentions(text: string, words: string[]) {
  return words.some((word) => new RegExp(`\\b${word}(?:es|s)?\\b`).test(text));
}

/** A word and the singular forms it may stand for, so "hours" meets "hour". */
function variants(word: string) {
  if (word.length <= 3) return [word];
  const forms = [word];
  if (word.endsWith('ies')) forms.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('es')) forms.push(word.slice(0, -2));
  if (word.endsWith('s') && !word.endsWith('ss')) forms.push(word.slice(0, -1));
  return forms;
}

/** A piece of text's words, without the stop words. */
function contentWords(text: string) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
    (word) => !STOP_WORDS.has(word),
  );
}

/** Every form of an entry's words, with no synonyms added. */
function entryTerms(text: string) {
  const terms = new Set<string>();
  for (const word of contentWords(text)) {
    for (const form of variants(word)) terms.add(form);
  }
  return terms;
}

/** The question's words plus every form and synonym each may stand for. */
function expand(words: string[]) {
  const expanded = new Set<string>();
  for (const word of words) {
    for (const form of variants(word)) {
      expanded.add(form);
      for (const group of SYNONYM_GROUPS) {
        if (!group.includes(form)) continue;
        for (const synonym of group) {
          for (const variant of variants(synonym)) expanded.add(variant);
        }
      }
    }
  }
  return expanded;
}

/** How well an entry answers a question: a title term weighs more than a body term. */
function score(entry: KnowledgeAnswer, asked: Set<string>) {
  const title = entryTerms(entry.title);
  const body = entryTerms(entry.body);
  let titleHits = 0;
  let bodyHits = 0;
  for (const term of asked) {
    if (title.has(term)) titleHits += 1;
    else if (body.has(term)) bodyHits += 1;
  }
  // One shared title term says what the entry is about; in the body it takes two.
  if (!titleHits && bodyHits < 2) return 0;
  return titleHits * 3 + bodyHits;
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
   * Answers a resident's question about MDRRMO from what MDRRMO maintains:
   * the public hotlines and the knowledge base. When nothing matches, or the
   * entries can't be read, it points to the hotline and `/faq` instead of
   * guessing (FR17).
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
    const grounded = await this.answerFromKnowledge(text);
    if (grounded) return grounded;
    if (mentions(text, OFFICE_WORDS)) {
      return `${officeInfo.name} is at ${officeInfo.address}. ${officeInfo.hours} For emergencies, call ${emergency}.`;
    }
    return `I don't have an answer for that yet. For emergencies, call ${emergency}, or check ${new URL('/faq', env.WEB_URL).toString()}.`;
  }

  /**
   * The best active entry's body, or null when none fits or the entries can't
   * be read. Ties go to the entry listed first (by title).
   */
  private async answerFromKnowledge(text: string): Promise<string | null> {
    let entries: KnowledgeAnswer[];
    try {
      entries = await this.repository.findActiveKnowledgeEntries();
    } catch (error) {
      this.logger.warn(`Reading the knowledge base failed: ${String(error)}`);
      return null;
    }
    const asked = expand(contentWords(text));
    let best: { entry: KnowledgeAnswer; score: number } | null = null;
    for (const entry of entries) {
      const entryScore = score(entry, asked);
      if (entryScore > (best?.score ?? 0)) best = { entry, score: entryScore };
    }
    return best?.entry.body ?? null;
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
