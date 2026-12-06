# Feedback

Tells residents their report landed and lets them follow it (EP2).

- API: `apps/api/src/feedback/`
- Web: `apps/web/src/features/feedback/`
- Shared: `packages/shared/src/feedback/`

## Endpoints

- `GET /feedback/status/:token` (public): the report as `reportStatusViewSchema`, for `/status/:token` (FR13). It carries only the status, `cancelledByResident`, the incident type, the barangay, `submittedAt`, `updatedAt` and `history`, each status the report moved to from its `report_edit` rows, oldest first. Never add personal details, the description or the location (NFR3). A malformed token is a 400 and an unknown one a 404. Rate limited per IP to 30 a minute and 300 an hour, so tokens can't be tried in bulk.

## Dashboard

None. Public page: `/status/:token`, `StatusPage`. It reads `feedbackQueries.status(token)` (null for a malformed or unknown token, which shows "Report not found") and refetches every minute while open. It shows the status badge, a line on what the status means, the steps from received to handled with when each was reached, the barangay, when the report was submitted and last updated, and the tracking code. A cancelled or invalid report shows only its line. `HotlineButtons` sits below either way.

`TrackReportForm`, on the resident home, opens that page from a tracking code or a pasted status link (`lib/tracking-code.ts` pulls the token out).
