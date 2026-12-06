import type { PublicAdvisory } from '@repo/shared';

/** The barangays a public advisory names, or "All of Miagao" for the municipality. */
export function targetLabel(advisory: PublicAdvisory) {
  return advisory.targetBarangays.length
    ? advisory.targetBarangays.map((barangay) => barangay.name).join(', ')
    : 'All of Miagao';
}
