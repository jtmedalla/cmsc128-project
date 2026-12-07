import type { PublicAdvisory } from '@repo/shared';

/** The barangays a public advisory names, or "All of Miagao" for the municipality. */
export function targetLabel(advisory: PublicAdvisory) {
  const [first, second, ...rest] = advisory.targetBarangays.map(
    (barangay) => barangay.name,
  );

  if (!first) return 'All of Miagao';
  if (!second) return first;
  if (rest.length === 0) return `${first} and ${second}`;
  return `${first}, ${second} and ${rest.length} more`;
}
