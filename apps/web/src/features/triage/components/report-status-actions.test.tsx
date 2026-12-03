import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { ReportStatusActions } from './report-status-actions';

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';

const post = () =>
  vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST');

describe('ReportStatusActions', () => {
  it('offers only the next moves the lifecycle allows', async () => {
    renderWithProviders(
      <ReportStatusActions reportId={id} status="validated" />,
    );
    expect(
      await screen.findByRole('button', { name: 'Mark dispatched' }),
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Mark invalid' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Validate' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark resolved' })).toBeNull();
  });

  it('offers nothing for a closed report', async () => {
    renderWithProviders(
      <>
        <p>Closed</p>
        <ReportStatusActions reportId={id} status="closed" />
      </>,
    );
    await screen.findByText('Closed');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('validates only after the responder confirms', async () => {
    respondWith(500, {});
    renderWithProviders(<ReportStatusActions reportId={id} status="pending" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Validate' }));
    expect(await screen.findByText('Validate this report?')).toBeDefined();
    expect(post()).toBeUndefined();

    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Validate',
      }),
    );
    await waitFor(() => expect(post()).toBeDefined());
    const [url, init] = post()!;
    expect(String(url)).toMatch(new RegExp(`/triage/reports/${id}/status$`));
    expect(JSON.parse(init!.body as string)).toEqual({ status: 'validated' });
  });

  it('marks dispatched without asking', async () => {
    respondWith(500, {});
    renderWithProviders(
      <ReportStatusActions reportId={id} status="validated" />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark dispatched' }),
    );
    await waitFor(() => expect(post()).toBeDefined());
    expect(JSON.parse(post()![1]!.body as string)).toEqual({
      status: 'dispatched',
    });
  });
});
