import type { Barangay } from '@repo/shared';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { geoQueries } from '@/features/geo';
import { renderWithProviders, respondWith } from '@/testing/render';
import { MapSearch } from './map-search';

let nextId = 0;

/* A barangay with just enough to search and frame. */
function barangay(name: string): Barangay {
  return {
    id: `0b9a3f4e-8c1d-4e2a-9f6b-${String(nextId++).padStart(12, '0')}`,
    name,
    centroid: { lng: 122.2, lat: 10.6 },
    boundary: null,
    isCoastal: false,
    isUpland: false,
    hazards: [],
  };
}

const TACAS = barangay('Tacas');
const KIRAYAN_TACAS = barangay('Kirayan Tacas');
const MATY = barangay('Mat-y');
const BARANGAYS = [
  KIRAYAN_TACAS,
  TACAS,
  MATY,
  barangay('Baybay Norte'),
  barangay('Baybay Sur'),
];

/* A Nominatim place as /geo/places returns it. */
const place = (label: string, lng: number) => ({
  label,
  point: { lng, lat: 10.64 },
  barangay: { id: TACAS.id, name: 'Tacas' },
});

/* Renders the search with the barangays already loaded. */
function renderSearch() {
  const onPick = vi.fn();
  // Fresh forever, so the seeded barangays aren't refetched from the stub.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(geoQueries.barangays().queryKey, BARANGAYS);
  renderWithProviders(<MapSearch onPick={onPick} />, { queryClient });
  return { onPick };
}

/* Types `text` into the box. */
async function type(text: string) {
  const input = await screen.findByRole('combobox', { name: 'Search places' });
  fireEvent.change(input, { target: { value: text } });
  return input;
}

/* Base UI needs pointerdown before click to select an option. */
function choose(option: HTMLElement) {
  fireEvent.pointerDown(option);
  fireEvent.click(option);
}

describe('MapSearch', () => {
  /* Barangays come from the cache, so suggestions need no request. */
  it('suggests barangays while typing, prefix matches first', async () => {
    respondWith(200, []);
    renderSearch();
    await type('tacas');

    const options = await screen.findAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual([
      'TacasBarangay',
      'Kirayan TacasBarangay',
    ]);
    expect(fetch).not.toHaveBeenCalled();
  });

  /* Picking a suggestion hands its barangay to the map. */
  it('picks a suggested barangay', async () => {
    respondWith(200, []);
    const { onPick } = renderSearch();
    await type('bay');

    choose(await screen.findByRole('option', { name: /Baybay Sur/ }));

    expect(onPick).toHaveBeenCalledWith({
      kind: 'barangay',
      barangay: BARANGAYS[4],
    });
  });

  /* Enter on a barangay name, spelled any way, skips Nominatim. */
  it('picks an exact barangay on Enter without geocoding', async () => {
    respondWith(200, []);
    const { onPick } = renderSearch();
    const input = await type('Brgy. MAT Y');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith({ kind: 'barangay', barangay: MATY });
    expect(fetch).not.toHaveBeenCalled();
  });

  /* Enter takes the suggestion the arrow keys are on. */
  it('picks the highlighted suggestion on Enter', async () => {
    respondWith(200, []);
    const { onPick } = renderSearch();
    const input = await type('bay');
    await screen.findAllByRole('option');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    await waitFor(() =>
      expect(input.getAttribute('aria-activedescendant')).toBeTruthy(),
    );
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith({
      kind: 'barangay',
      barangay: BARANGAYS[3],
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  /* Enter right after Escape, while the list is still closing, must search. */
  it('searches on Enter after Escape closes a highlighted list', async () => {
    respondWith(200, []);
    renderSearch();
    const input = await type('bay');
    await screen.findAllByRole('option');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    await waitFor(() =>
      expect(input.getAttribute('aria-activedescendant')).toBeTruthy(),
    );
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toContain(
      '/geo/places?q=bay',
    );
  });

  /* One place found: no list, straight to it. */
  it('searches places on Enter and picks a single result', async () => {
    const church = place('Miag-ao Church, Zulueta Avenue, Bolho', 122.235);
    respondWith(200, [church]);
    const { onPick } = renderSearch();
    const input = await type('Miagao Church');

    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() =>
      expect(onPick).toHaveBeenCalledWith({ kind: 'place', place: church }),
    );
    const url = String(vi.mocked(fetch).mock.calls[0]![0]);
    expect(url).toContain('/geo/places?q=Miagao+Church');
  });

  /* Several places: the responder chooses. */
  it('lists several places to choose from', async () => {
    const churches = [
      place('Miag-ao Church, Zulueta Avenue, Bolho', 122.235),
      place('San Jose Church, San Jose Road, Mabayan', 122.21),
    ];
    respondWith(200, churches);
    const { onPick } = renderSearch();
    fireEvent.keyDown(await type('church'), { key: 'Enter' });

    choose(await screen.findByRole('option', { name: /San Jose Church/ }));

    expect(onPick).toHaveBeenCalledWith({ kind: 'place', place: churches[1] });
  });

  /* An empty list means Nominatim looked and found nothing. */
  it('says when no place matches', async () => {
    respondWith(200, []);
    const { onPick } = renderSearch();
    fireEvent.keyDown(await type('zzqx'), { key: 'Enter' });

    expect(
      (await screen.findByText('No place in Miagao matches.')).textContent,
    ).toBeTruthy();
    expect(onPick).not.toHaveBeenCalled();
  });

  /* 503 means Nominatim couldn't be reached: a different message. */
  it('says when place search is unavailable', async () => {
    respondWith(503, { statusCode: 503 });
    renderSearch();
    fireEvent.keyDown(await type('church'), { key: 'Enter' });

    expect(
      await screen.findByText(
        'Place search is unavailable. Try again or pan the map.',
      ),
    ).toBeTruthy();
  });

  /* Emptying the box removes the result from the map. */
  it('clears the result when the box is emptied', async () => {
    respondWith(200, []);
    const { onPick } = renderSearch();
    const input = await type('Brgy. Mat-y');
    fireEvent.keyDown(input, { key: 'Enter' });

    fireEvent.change(input, { target: { value: '' } });

    expect(onPick).toHaveBeenLastCalledWith(null);
  });
});
