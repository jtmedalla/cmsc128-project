import { REPORT_EVENTS } from '@repo/shared';
import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, respondWith } from '@/testing/render';
import { IncidentsWorkspace } from '../components/incidents-workspace';
import { useReportLiveUpdates } from './use-report-live-updates';

// Handlers the page subscribed, so a test can push an event as the server would.
const handlers = vi.hoisted(() => new Map<string, () => void>());
vi.mock('@/features/realtime', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/realtime')>()),
  useRealtimeEvent: (event: string, handler: () => void) => {
    handlers.set(event, handler);
  },
  useRealtimeReconnect: () => {},
}));

/** Fires `event` as if the realtime server pushed it. */
function emit(event: string) {
  act(() => handlers.get(event)?.());
}

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
const at = new Date().toISOString();

// A report just submitted, as the feed API sends it.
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

/** The incidents page as the dashboard layout runs it: listening for report events. */
function LiveIncidents() {
  useReportLiveUpdates();
  return <IncidentsWorkspace />;
}

describe('useReportLiveUpdates', () => {
  it('shows a new report in the feed without a page refresh', async () => {
    respondWith(200, []);
    renderWithProviders(<LiveIncidents />, { path: '/dashboard/incidents' });
    expect(await screen.findByText('No reports yet')).toBeDefined();

    respondWith(200, [item]);
    emit(REPORT_EVENTS.created);

    expect(await screen.findByText('Gataas na baha diri')).toBeDefined();
    expect(screen.getByText('New')).toBeDefined();
  });
});
