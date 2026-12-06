import { z } from 'zod';
import { stringToDate } from '../codecs.js';
import { reportStatusSchema } from '../enums.js';

/** A tracking token as `/status/:token` carries it: base64url. */
export const trackingTokenSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/, 'Not a tracking token');

export const trackingTokenParamsSchema = z.object({
  token: trackingTokenSchema,
});

/**
 * A report as the public status page shows it. Anyone with the link can read
 * it, so it carries no personal details, description or location (NFR3).
 */
export const reportStatusViewSchema = z.object({
  status: reportStatusSchema,
  /** The resident cancelled it from chat, which marked it `invalid`. */
  cancelledByResident: z.boolean(),
  incidentType: z.object({ code: z.string(), name: z.string() }).nullable(),
  barangay: z.object({ name: z.string() }).nullable(),
  submittedAt: stringToDate,
  updatedAt: stringToDate,
  /** Each status the report moved to, oldest first. */
  history: z.array(z.object({ status: reportStatusSchema, at: stringToDate })),
});
export type ReportStatusView = z.output<typeof reportStatusViewSchema>;
