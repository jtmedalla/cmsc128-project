import { afterEach, describe, expect, it, vi } from 'vitest';
import { type PlaceDeps, resolvePlace } from './place.js';

const tacas = { id: 'tacas' };
const igtuba = { id: 'igtuba' };
const point = { lng: 122.23, lat: 10.64 };

describe('resolvePlace', () => {
  const barangays = { findIn: vi.fn(), mentionedIn: vi.fn() };
  const geocoding = { geocode: vi.fn() };
  const deps = { barangays, geocoding } as unknown as PlaceDeps;

  afterEach(() => vi.resetAllMocks());

  it('takes the barangay a text names, with a point inside it', async () => {
    barangays.findIn.mockResolvedValue(tacas);
    geocoding.geocode.mockResolvedValue({ point, barangay: tacas });

    await expect(resolvePlace('Purok 3, Tacas', {}, deps)).resolves.toEqual({
      barangayId: 'tacas',
      named: true,
      locationText: 'Purok 3, Tacas',
      location: point,
    });
  });

  it('drops a point outside the named barangay', async () => {
    barangays.findIn.mockResolvedValue(tacas);
    geocoding.geocode.mockResolvedValue({ point, barangay: igtuba });

    const place = await resolvePlace('church, Tacas', {}, deps);
    expect(place).toMatchObject({ barangayId: 'tacas', location: null });
  });

  it('takes the barangay a landmark geocodes to', async () => {
    barangays.findIn.mockResolvedValue(null);
    geocoding.geocode.mockResolvedValue({ point, barangay: tacas });

    const place = await resolvePlace('Miagao Church', {}, deps);
    expect(place).toMatchObject({
      barangayId: 'tacas',
      named: false,
      location: point,
    });
  });

  it('keeps a landmark in `within`, with a point only inside it', async () => {
    barangays.findIn.mockResolvedValue(null);
    geocoding.geocode.mockResolvedValue({ point, barangay: igtuba });

    const place = await resolvePlace(
      'sa may church',
      { within: 'tacas' },
      deps,
    );
    expect(place).toMatchObject({ barangayId: 'tacas', location: null });
  });

  it("ignores a barangay the resident didn't write", async () => {
    barangays.findIn.mockResolvedValue(igtuba);
    barangays.mentionedIn.mockResolvedValue([]);
    geocoding.geocode.mockResolvedValue({ point, barangay: igtuba });

    const place = await resolvePlace(
      'sunog sa simbahan',
      { written: 'simbahan, Igtuba', place: 'simbahan' },
      deps,
    );
    expect(place).toEqual({
      barangayId: null,
      named: false,
      locationText: 'simbahan',
      location: null,
    });
  });

  it('resolves no barangay when nothing names or places one', async () => {
    barangays.findIn.mockResolvedValue(null);
    geocoding.geocode.mockResolvedValue(null);

    const place = await resolvePlace('near the plaza', {}, deps);
    expect(place).toMatchObject({ barangayId: null, location: null });
  });

  it("doesn't geocode without a place", async () => {
    barangays.findIn.mockResolvedValue(tacas);

    const place = await resolvePlace('baha sa Tacas', { place: null }, deps);
    expect(geocoding.geocode).not.toHaveBeenCalled();
    expect(place).toMatchObject({ barangayId: 'tacas', locationText: null });
  });
});
