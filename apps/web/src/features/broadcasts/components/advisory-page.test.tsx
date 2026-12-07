import { QueryClient } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import type { PublicAdvisory } from '@repo/shared';
import { describe, expect, it } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { broadcastQueries } from '../queries';
import { AdvisoryContent } from './advisory-page';

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';

const advisory: PublicAdvisory = {
  id,
  title: 'Gale warning',
  messageBody: 'Stay clear of the shore.',
  sentAt: new Date('2026-10-29T08:30:00.000Z'),
  targetBarangays: [
    {
      id: '18a6d8d4-8e2c-4c77-a39a-9e90ed21b381',
      name: 'Baybay Norte',
    },
  ],
};

describe('AdvisoryPage', () => {
  it('shows the advisory, its target and a link back to the list', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    queryClient.setQueryData(
      broadcastQueries.publicDetail(id).queryKey,
      advisory,
    );
    renderWithProviders(<AdvisoryContent advisoryId={id} />, { queryClient });

    expect(
      await screen.findByRole('heading', { name: 'Gale warning' }),
    ).toBeDefined();
    expect(screen.getByText(/Baybay Norte/)).toBeDefined();
    expect(screen.getByText('Stay clear of the shore.')).toBeDefined();
    expect(
      screen.getByRole('link', { name: 'All advisories' }).getAttribute('href'),
    ).toBe('/advisories');
  });

  it('offers a link back when the advisory is not published', async () => {
    respondWith(404, { message: 'Advisory not found' });
    renderWithProviders(<AdvisoryContent advisoryId={id} />);

    expect(
      await screen.findByText("This advisory isn't available."),
    ).toBeDefined();
    expect(
      screen
        .getByRole('button', { name: 'Back to advisories' })
        .getAttribute('href'),
    ).toBe('/advisories');
  });

  it('offers a retry when the API fails', async () => {
    respondWith(500, {});
    renderWithProviders(<AdvisoryContent advisoryId={id} />);

    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeDefined();
  });
});
