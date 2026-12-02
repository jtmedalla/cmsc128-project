import { z } from 'zod';

/** MDRRMO's public office details, as `/info` and the chatbot show them. */
export const officeInfoSchema = z.object({
  name: z.string(),
  address: z.string(),
  /** When the office and its operations center are open. */
  hours: z.string(),
});
export type OfficeInfo = z.infer<typeof officeInfoSchema>;

/**
 * Static until admins edit it (#70). Matches the office entry seeded into the
 * knowledge base, so `/info` (#55) and chat answers agree.
 */
export const officeInfo = {
  name: 'MDRRMO Miagao',
  address: 'Municipal Hall, Miagao, Iloilo',
  hours:
    'The operations center answers calls 24 hours a day. The office is open Monday to Friday, 8 AM to 5 PM.',
} satisfies OfficeInfo;
