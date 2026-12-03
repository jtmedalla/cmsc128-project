import { z } from 'zod';
import { languageSchema } from '../enums.js';

/** An active knowledge-base entry, as `/faq` and chat answers use it. */
export const faqEntrySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  language: languageSchema,
});
export type FaqEntry = z.infer<typeof faqEntrySchema>;
