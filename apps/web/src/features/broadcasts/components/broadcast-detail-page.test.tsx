import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { BroadcastDetailContent } from './broadcast-detail-page';

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';

const advisory = {
  id,
  kind: 'advisory',
  title: 'Gale warning',
  messageBody: 'Stay clear of the shore.',
  sentAt: '2026-10-29T08:30:00.000Z',
  createdBy: { id: 'responder-1', name: 'Maria Santos' },
  target: {
    barangays: [
      {
        id: '18a6d8d4-8e2c-4c77-a39a-9e90ed21b381',
        name: 'Baybay Norte',
      },
    ],
    hazards: ['storm_surge'],
    landTypes: ['coastal'],
  },
  deliveries: [
    {
      id: 'e237cfe4-c57f-4ad0-9c3e-179ca1a646b6',
      resident: {
        id: 'e5db072e-d874-488f-937a-a1cd6f8b05f8',
        name: 'Juan Dela Cruz',
      },
      barangay: {
        id: '18a6d8d4-8e2c-4c77-a39a-9e90ed21b381',
        name: 'Baybay Norte',
      },
      channel: 'messenger',
      status: 'sent',
      sentAt: '2026-10-29T08:30:00.000Z',
    },
    {
      id: '5aa6eeb1-2460-4d06-bc99-3b3d06839a2f',
      resident: {
        id: 'aa5ac2e9-949f-43d6-a247-3b626a0de985',
        name: 'Maria Reyes',
      },
      barangay: null,
      channel: 'messenger',
      status: 'failed',
      sentAt: null,
    },
  ],
  deliveryCounts: { queued: 0, sent: 1, failed: 1, outside_window: 0 },
};

describe('BroadcastDetailPage', () => {
  it('shows the advisory and its delivery outcomes', async () => {
    respondWith(200, advisory);
    renderWithProviders(<BroadcastDetailContent broadcastId={id} />);

    expect(
      await screen.findByRole('heading', { name: 'Gale warning' }),
    ).toBeDefined();
    expect(screen.getByText('Stay clear of the shore.')).toBeDefined();
    expect(screen.getByText(/Sent by Maria Santos/)).toBeDefined();
    expect(screen.getByText('Storm surge')).toBeDefined();
    expect(screen.getByText('Coastal')).toBeDefined();
    expect(screen.getAllByText('Baybay Norte')).toHaveLength(2);
    expect(screen.getByText('Total deliveries')).toBeDefined();
    expect(screen.getByText('2')).toBeDefined();
    expect(screen.getByText('Juan Dela Cruz')).toBeDefined();
    expect(screen.getByText('Maria Reyes')).toBeDefined();
    expect(screen.getByText('Outside messaging window')).toBeDefined();
  });

  it('searches deliveries by resident name', async () => {
    respondWith(200, advisory);
    renderWithProviders(<BroadcastDetailContent broadcastId={id} />);

    await screen.findByText('Juan Dela Cruz');
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Search deliveries by resident' }),
      { target: { value: 'maria' } },
    );

    expect(screen.getByText('Maria Reyes')).toBeDefined();
    expect(screen.queryByText('Juan Dela Cruz')).toBeNull();
  });

  it('filters deliveries by status', async () => {
    respondWith(200, advisory);
    renderWithProviders(<BroadcastDetailContent broadcastId={id} />);

    await screen.findByText('Juan Dela Cruz');
    fireEvent.click(
      screen.getByRole('combobox', {
        name: 'Filter deliveries by status',
      }),
    );
    const failed = await screen.findByRole('option', { name: 'Failed' });
    fireEvent.pointerDown(failed);
    fireEvent.click(failed);

    expect(screen.getByText('Maria Reyes')).toBeDefined();
    expect(screen.queryByText('Juan Dela Cruz')).toBeNull();
  });

  it('offers a link back when the advisory does not exist', async () => {
    respondWith(404, { message: 'Broadcast not found' });
    renderWithProviders(<BroadcastDetailContent broadcastId={id} />);

    expect(
      await screen.findByText("This broadcast doesn't exist."),
    ).toBeDefined();
    expect(
      screen
        .getByRole('button', { name: 'Back to broadcasts' })
        .getAttribute('href'),
    ).toBe('/dashboard/broadcasts');
  });

  it('offers a retry when the API fails', async () => {
    respondWith(500, {});
    renderWithProviders(<BroadcastDetailContent broadcastId={id} />);

    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeDefined();
  });
});
