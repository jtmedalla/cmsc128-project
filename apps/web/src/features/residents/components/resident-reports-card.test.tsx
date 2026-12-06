import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { ResidentReportsCard } from './resident-reports-card';

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';

describe('ResidentReportsCard', () => {
  it('lists each report with a link to its full report', async () => {
    respondWith(200, [
      {
        id,
        status: 'pending',
        severity: 'high',
        createdAt: '2026-11-20T08:00:00.000Z',
      },
    ]);
    renderWithProviders(<ResidentReportsCard residentId={id} />);
    const link = await screen.findByRole('button', {
      name: 'Open full report',
    });
    expect(link.getAttribute('href')).toBe(`/dashboard/incidents/${id}`);
  });

  it('says so when the resident has no reports', async () => {
    respondWith(200, []);
    renderWithProviders(<ResidentReportsCard residentId={id} />);
    expect(await screen.findByText('No reports yet')).toBeDefined();
  });

  it('offers a retry when loading fails', async () => {
    respondWith(500, {});
    renderWithProviders(<ResidentReportsCard residentId={id} />);
    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeDefined();
  });
});
