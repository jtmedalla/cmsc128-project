import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { StatusPage } from './status-page';

const view = {
  status: 'dispatched',
  cancelledByResident: false,
  incidentType: { code: 'fire', name: 'Fire' },
  barangay: { name: 'Baybay Norte' },
  submittedAt: '2026-12-01T02:00:00.000Z',
  updatedAt: '2026-12-01T02:10:00.000Z',
  history: [
    { status: 'validated', at: '2026-12-01T02:05:00.000Z' },
    { status: 'dispatched', at: '2026-12-01T02:10:00.000Z' },
  ],
};

describe('StatusPage', () => {
  it('shows the report’s status, type, barangay and progress', async () => {
    respondWith(200, view);
    renderWithProviders(<StatusPage token="tok" />);

    expect(
      await screen.findByText('Responders are on their way.'),
    ).toBeTruthy();
    expect(screen.getByText('Fire')).toBeTruthy();
    expect(screen.getByText('Baybay Norte')).toBeTruthy();
    expect(screen.getByText('Dispatched')).toBeTruthy();
    expect(screen.getByText(/Responders on the way/).textContent).toContain(
      '(done)',
    );
    expect(screen.getByText(/Incident handled/).textContent).toContain(
      '(not yet)',
    );
    expect(vi.mocked(fetch).mock.calls[0]![0]).toMatch(
      /\/feedback\/status\/tok$/,
    );
  });

  it('checks again when the resident taps Refresh', async () => {
    respondWith(200, view);
    renderWithProviders(<StatusPage token="tok" />);
    expect(await screen.findByText('Checked just now')).toBeTruthy();

    respondWith(200, { ...view, status: 'resolved' });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('Responders have handled the incident.'),
    ).toBeTruthy();
    expect(vi.mocked(fetch)).toHaveBeenCalledOnce();
  });

  it('says the resident cancelled a report they cancelled from chat', async () => {
    respondWith(200, {
      ...view,
      status: 'invalid',
      cancelledByResident: true,
      history: [{ status: 'invalid', at: '2026-12-01T02:05:00.000Z' }],
    });
    renderWithProviders(<StatusPage token="tok" />);

    expect(await screen.findByText('You cancelled this report.')).toBeTruthy();
    expect(screen.queryByText(/Responders on the way/)).toBeNull();
  });

  it('says so when no report has the token', async () => {
    respondWith(404, { statusCode: 404 });
    renderWithProviders(<StatusPage token="nope" />);

    expect(await screen.findByText('Report not found')).toBeTruthy();
    expect(screen.getByText('Call 911')).toBeTruthy();
  });

  it('offers a retry when the status fails to load', async () => {
    respondWith(500, {});
    renderWithProviders(<StatusPage token="tok" />);

    expect(await screen.findByText("Couldn't load your report")).toBeTruthy();
    respondWith(200, view);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByText('Responders are on their way.'),
    ).toBeTruthy();
  });
});
