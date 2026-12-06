import { z } from 'zod';
import {
  barangayLandTypeSchema,
  broadcastKindSchema,
  deliveryStatusSchema,
  hazardTypeSchema,
  sourceChannelSchema,
} from '../enums.js';
import { stringToDate } from '../codecs.js';

const deliveryCountsSchema = z.record(deliveryStatusSchema, z.int().min(0));

export const advisoryCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    message: z.string().trim().min(1).max(2000),
    targetBarangayIds: z.array(z.uuid()).max(119).default([]),
    targetHazards: z.array(hazardTypeSchema).max(5).default([]),
    targetLandTypes: z.array(barangayLandTypeSchema).max(2).default([]),
  })
  .strict();
export type AdvisoryCreate = z.infer<typeof advisoryCreateSchema>;

export const broadcastIdParamsSchema = z.object({ id: z.uuid() });

/** A sent broadcast of any kind, as responder lists show it. */
export const broadcastSummarySchema = z.object({
  id: z.uuid(),
  kind: broadcastKindSchema,
  title: z.string().nullable(),
  messageBody: z.string(),
  sentAt: stringToDate,
  createdBy: z.object({
    id: z.string(),
    name: z.string(),
  }),
  /** Deliveries per status; their total is how many sends were attempted. */
  deliveries: deliveryCountsSchema,
});
export type BroadcastSummary = z.output<typeof broadcastSummarySchema>;

export const broadcastDetailSchema = broadcastSummarySchema
  .omit({ deliveries: true })
  .extend({
    target: z.object({
      barangays: z.array(
        z.object({
          id: z.uuid(),
          name: z.string().nullable(),
        }),
      ),
      hazards: z.array(hazardTypeSchema),
      landTypes: z.array(barangayLandTypeSchema),
    }),
    deliveries: z.array(
      z.object({
        id: z.uuid(),
        resident: z.object({
          id: z.uuid(),
          name: z.string().nullable(),
        }),
        barangay: z
          .object({
            id: z.uuid(),
            name: z.string(),
          })
          .nullable(),
        channel: sourceChannelSchema,
        status: deliveryStatusSchema,
        sentAt: stringToDate.nullable(),
      }),
    ),
    deliveryCounts: deliveryCountsSchema,
  });
export type BroadcastDetail = z.output<typeof broadcastDetailSchema>;
