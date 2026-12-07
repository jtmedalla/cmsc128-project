import { z } from 'zod';
import { geoMultiPolygon, geoPoint } from '../codecs.js';
import { hazardTypeSchema } from '../enums.js';

export const barangaySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  centroid: geoPoint,
  boundary: geoMultiPolygon.nullable(),
  isCoastal: z.boolean(),
  isUpland: z.boolean(),
  hazards: z.array(hazardTypeSchema),
});
export type Barangay = z.infer<typeof barangaySchema>;

/** "Barangay", "Brgy." or "Bgy." before a name. */
export const BARANGAY_PREFIX = /^\s*(barangay|brgy|bgy)\b\.?/i;

/**
 * Reduces a barangay name to a comparable key, ignoring case, accents,
 * punctuation, a "Brgy." prefix and a "(Pob.)" suffix.
 */
export function barangayKey(name: string) {
  return name
    .normalize('NFD')
    .toLowerCase()
    .replace(BARANGAY_PREFIX, '')
    .replace(/\(pob\.?\)|\bpoblacion\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export const barangayIdParamsSchema = z.object({ id: z.uuid() });

/** What admins can change; names and boundaries stay as seeded. */
export const barangayUpdateSchema = barangaySchema.pick({
  isCoastal: true,
  isUpland: true,
  hazards: true,
});
export type BarangayUpdate = z.infer<typeof barangayUpdateSchema>;
