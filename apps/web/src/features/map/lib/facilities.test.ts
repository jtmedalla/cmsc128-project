import { describe, expect, it } from 'vitest';
import { FACILITIES } from './facilities';

/* Miagao's extent, from its barangay boundaries. */
const BOUNDS = { west: 122.09, east: 122.28, south: 10.6, north: 10.76 };

describe('FACILITIES', () => {
  /* Catches swapped lat/lng and points copied from a neighboring town. */
  it.each(FACILITIES)('places $name inside Miagao', ({ lng, lat }) => {
    expect(lng).toBeGreaterThan(BOUNDS.west);
    expect(lng).toBeLessThan(BOUNDS.east);
    expect(lat).toBeGreaterThan(BOUNDS.south);
    expect(lat).toBeLessThan(BOUNDS.north);
  });

  /* Every point is traceable, and a source isn't used twice. */
  it('gives each facility its own valid source', () => {
    const sources = FACILITIES.map((facility) => facility.source);
    for (const source of sources) {
      expect(source).toMatch(/^(osm:[nwr]\d+|mdrrmo)$/);
    }
    const osm = sources.filter((source) => source !== 'mdrrmo');
    expect(new Set(osm).size).toBe(osm.length);
  });
});
