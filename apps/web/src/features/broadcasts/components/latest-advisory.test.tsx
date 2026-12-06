import { QueryClient } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import type { PublicAdvisory } from '@repo/shared';
import { describe, expect, it } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { broadcastQueries } from '../queries';
import { LatestAdvisory } from './latest-advisory';

const latest: PublicAdvisory = {
  id: '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b',
  title: 'Gale warning',
  messageBody: 'Stay clear of the shore.',
  sentAt: new Date('2026-10-29T08:30:00.000Z'),
  targetBarangays: [],
};

function renderLatest(advisory: PublicAdvisory) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(broadcastQueries.publicPage(1).queryKey, {
    items: [advisory],
    page: 1,
    pageSize: 10,
    total: 1,
  });
  return renderWithProviders(<LatestAdvisory />, { queryClient });
}

describe('LatestAdvisory', () => {
  it('shows the newest advisory and links to the full list', async () => {
    renderLatest(latest);

    expect(await screen.findByText('Gale warning')).toBeDefined();
    expect(screen.getByText(/All of Miagao/)).toBeDefined();
    expect(
      screen.getByRole('link', { name: /Gale warning/ }).getAttribute('href'),
    ).toBe(`/advisories/${latest.id}`);
    expect(
      screen
        .getByRole('button', { name: 'All advisories' })
        .getAttribute('href'),
    ).toBe('/advisories');
  });

  it('says when there are no advisories', async () => {
    respondWith(200, { items: [], page: 1, pageSize: 10, total: 0 });
    renderWithProviders(<LatestAdvisory />);

    expect(await screen.findByText('No advisories yet')).toBeDefined();
  });

  it('offers a retry when the API fails', async () => {
    respondWith(500, {});
    renderWithProviders(<LatestAdvisory />);

    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeDefined();
  });
});
