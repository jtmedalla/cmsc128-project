import { z } from 'zod';

/** MDRRMO's public office details, as `/info` and the chatbot show them. */
export const officeInfoSchema = z.object({
  name: z.string(),
  address: z.string(),
  /** When the office and its operations center are open. */
  hours: z.string(),
  /** The office's own landline, separate from the partner-agency hotlines. */
  phone: z.string(),
  /** The Facebook page residents can message, as shown on `/info`. */
  facebook: z.string(),
  /** Who works at the office, by role; there is no public directory yet. */
  staff: z.string(),
});
export type OfficeInfo = z.infer<typeof officeInfoSchema>;

/**
 * Static until admins edit it (#70). Matches the office entry seeded into the
 * knowledge base, so `/info` (#55) and chat answers agree.
 */
export const officeInfo = {
  name: 'MDRRMO Miagao',
  address: 'Municipal Hall, Poblacion, Miagao, Iloilo',
  hours: 'Open 24/7 for emergencies',
  phone: '(033) 315-0000',
  facebook: 'MIGO Miagao page',
  staff: 'Head: MDRRM Officer · Operations · Admin',
} satisfies OfficeInfo;
