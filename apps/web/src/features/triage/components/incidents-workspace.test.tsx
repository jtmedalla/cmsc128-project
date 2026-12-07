import {
  configure,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useRouterState } from '@tanstack/react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { IncidentsWorkspace } from './incidents-workspace';

// A loaded CI runner can take over the default 1000 ms to render the page.
configure({ asyncUtilTimeout: 3000 });

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
const at = '2026-10-29T08:30:00.000Z';

// One feed item as the API sends it.
const item = {
  id,
  status: 'pending',
  isProxy: false,
  incidentType: { id, code: 'flood', name: 'Flood' },
  severity: 'moderate',
  barangay: { id, name: 'Tacas' },
  locationText: null,
  location: null,
  incidentAt: null,
  sourceChannel: 'messenger',
  parsedAutomatically: false,
  parseConfidence: null,
  resident: { id, name: 'Andrian' },
  creator: null,
  victimCount: 0,
  firstMessage: 'Gataas na baha diri',
  cancelledByResident: false,
  createdAt: at,
  updatedAt: at,
};

// Shows the current query string, so a test can see what the page wrote to the URL.
function SearchProbe() {
  const search = useRouterState({ select: (s) => s.location.searchStr });
  return <output aria-label="URL search">{search}</output>;
}

const other = {
  ...item,
  id: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
  incidentType: { id, code: 'fire', name: 'Fire' },
  severity: 'critical',
  barangay: { id, name: 'Baybay Sur' },
  resident: { id, name: 'Bea' },
  firstMessage: 'May sunog',
};

describe('IncidentsWorkspace', () => {
  it('lists reports as cards that open the quick view on the same route', async () => {
    respondWith(200, [item]);
    renderWithProviders(<IncidentsWorkspace />, {
      path: '/dashboard/incidents',
    });
    expect(await screen.findByText('Gataas na baha diri')).toBeDefined();
    expect(screen.getByText('Andrian')).toBeDefined();
    expect(screen.getByText('Tacas')).toBeDefined();
    // Older than 5 minutes, so not marked New.
    expect(screen.queryByText('New')).toBeNull();
    expect(
      screen.getByRole('link', { name: /Flood/ }).getAttribute('href'),
    ).toBe(`/dashboard/incidents?report=${id}`);
  });

  it('marks a report the resident cancelled', async () => {
    respondWith(200, [
      { ...item, status: 'invalid', cancelledByResident: true },
    ]);
    renderWithProviders(<IncidentsWorkspace />, {
      path: '/dashboard/incidents',
    });
    const badge = await screen.findByText('Cancelled');
    expect(badge.closest('[title]')?.getAttribute('title')).toBe(
      'Cancelled by the resident from chat',
    );
  });

  it('prompts to select a report before one is chosen', async () => {
    respondWith(200, [item]);
    renderWithProviders(<IncidentsWorkspace />, {
      path: '/dashboard/incidents',
    });
    expect(
      await screen.findByText('Select a report to see its details'),
    ).toBeDefined();
  });

  it('offers a retry when the list fails', async () => {
    respondWith(500, {});
    renderWithProviders(<IncidentsWorkspace />, {
      path: '/dashboard/incidents',
    });
    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeDefined();
  });

  it('switches to the table through ?view=table', async () => {
    respondWith(200, [item]);
    renderWithProviders(
      <>
        <IncidentsWorkspace />
        <SearchProbe />
      </>,
      { path: '/dashboard/incidents' },
    );
    fireEvent.click(await screen.findByRole('tab', { name: 'Table' }));
    await waitFor(() =>
      expect(screen.getByLabelText('URL search').textContent).toBe(
        '?view=table',
      ),
    );
  });

  it('lists reports as table rows that the search filters', async () => {
    respondWith(200, [item, other]);
    renderWithProviders(<IncidentsWorkspace view="table" />, {
      path: '/dashboard/incidents',
    });
    expect(await screen.findByRole('table')).toBeDefined();
    expect(screen.getByText('Gataas na baha diri')).toBeDefined();
    expect(screen.getByText('May sunog')).toBeDefined();
    // On desktop the type opens the quick view, not the full page.
    expect(
      screen.getByRole('link', { name: /Flood/ }).getAttribute('href'),
    ).toBe(`/dashboard/incidents?report=${id}`);

    fireEvent.change(screen.getByLabelText('Search incidents'), {
      target: { value: 'sunog' },
    });
    expect(screen.queryByText('Gataas na baha diri')).toBeNull();
    expect(screen.getByText('May sunog')).toBeDefined();
  });

  it('orders table rows by ?sort and ?dir', async () => {
    respondWith(200, [item, other]);
    renderWithProviders(
      <IncidentsWorkspace view="table" sort="severity" dir="asc" />,
      { path: '/dashboard/incidents' },
    );
    await screen.findByRole('table');
    // Moderate ranks below critical, so it comes first ascending.
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]?.textContent).toContain('Flood');
    expect(rows[1]?.textContent).toContain('Fire');
  });

  it('opens the quick view when a table row is clicked', async () => {
    respondWith(200, [item]);
    renderWithProviders(
      <>
        <IncidentsWorkspace view="table" />
        <SearchProbe />
      </>,
      { path: '/dashboard/incidents' },
    );
    fireEvent.click(await screen.findByText('Gataas na baha diri'));
    await waitFor(() =>
      expect(screen.getByLabelText('URL search').textContent).toBe(
        `?report=${id}`,
      ),
    );
  });

  it('switches to the board through ?view=board', async () => {
    respondWith(200, [item]);
    renderWithProviders(
      <>
        <IncidentsWorkspace />
        <SearchProbe />
      </>,
      { path: '/dashboard/incidents' },
    );
    fireEvent.click(await screen.findByRole('tab', { name: 'Board' }));
    await waitFor(() =>
      expect(screen.getByLabelText('URL search').textContent).toBe(
        '?view=board',
      ),
    );
  });

  it('puts each card under its status with a count the search lowers', async () => {
    respondWith(200, [item, { ...other, status: 'dispatched' }]);
    renderWithProviders(<IncidentsWorkspace view="board" />, {
      path: '/dashboard/incidents',
    });
    const pending = await screen.findByRole('region', {
      name: 'Pending reports',
    });
    const dispatched = screen.getByRole('region', {
      name: 'Dispatched reports',
    });
    const closed = screen.getByRole('region', { name: 'Closed reports' });
    expect(within(pending).getByText('Gataas na baha diri')).toBeDefined();
    expect(within(pending).getByText('1')).toBeDefined();
    expect(within(dispatched).getByText('May sunog')).toBeDefined();
    // An empty status still gets its column.
    expect(within(closed).getByText('0')).toBeDefined();
    expect(within(closed).getByText('No reports')).toBeDefined();
    // On desktop a card opens the quick view, not the full page.
    expect(within(pending).getByRole('link').getAttribute('href')).toBe(
      `/dashboard/incidents?report=${id}`,
    );

    fireEvent.change(screen.getByLabelText('Search incidents'), {
      target: { value: 'sunog' },
    });
    expect(within(pending).getByText('0')).toBeDefined();
    expect(within(dispatched).getByText('1')).toBeDefined();
  });

  it('opens the quick view in a sheet over the board', async () => {
    // A fresh response per request: the board and the quick view both fetch.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify([item])))),
    );
    renderWithProviders(<IncidentsWorkspace view="board" selectedId={id} />, {
      path: '/dashboard/incidents',
    });
    await screen.findByRole('region', { name: 'Pending reports' });
    expect(screen.getByRole('dialog', { name: 'Quick view' })).toBeDefined();
  });

  it('lets cards drag unless their report is closed or invalid', async () => {
    respondWith(200, [item, { ...other, status: 'closed' }]);
    renderWithProviders(<IncidentsWorkspace view="board" />, {
      path: '/dashboard/incidents',
    });
    const pending = await screen.findByRole('region', {
      name: 'Pending reports',
    });
    const closed = screen.getByRole('region', { name: 'Closed reports' });
    const card = within(pending).getByRole('link');
    expect(card.getAttribute('aria-roledescription')).toBe('draggable card');
    expect(card.getAttribute('aria-disabled')).toBe('false');
    // A closed card is a plain link to its quick view, not a disabled one.
    const closedCard = within(closed).getByRole('link');
    expect(closedCard.hasAttribute('aria-disabled')).toBe(false);
    expect(closedCard.hasAttribute('aria-roledescription')).toBe(false);
  });

  it('shows the table alone until a report is picked, then the sheet', async () => {
    respondWith(200, [item]);
    const { unmount } = renderWithProviders(
      <IncidentsWorkspace view="table" />,
      { path: '/dashboard/incidents' },
    );
    await screen.findByRole('table');
    expect(screen.queryByRole('region', { name: 'Details' })).toBeNull();
    unmount();

    // A fresh response per request: the list and the quick view both fetch.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify([item])))),
    );
    renderWithProviders(<IncidentsWorkspace view="table" selectedId={id} />, {
      path: '/dashboard/incidents',
    });
    await screen.findByRole('table');
    expect(screen.getByRole('dialog', { name: 'Quick view' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Details' })).toBeDefined();
  });
});
