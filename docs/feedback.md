# Feedback

Tells residents their report landed and lets them follow it (EP2). Not built yet.

- API: `apps/api/src/feedback/`
- Web: `apps/web/src/features/feedback/`

## Dashboard

None. Public page: `/status/:token` (stub). It shows only status, incident type, barangay and timestamps, never personal details.

`TrackReportForm`, on the resident home, opens that page from a tracking code or a pasted status link (`lib/tracking-code.ts` pulls the token out).
