# Broadcasts

Lets responders send advisories to residents and track delivery (EP5).

- API: `apps/api/src/broadcasts/`
- Web: `apps/web/src/features/broadcasts/`
- Schemas: `packages/shared/src/broadcasts/`

## Endpoints

- `POST /broadcasts/advisories` (responders and admins): creates and sends an advisory, storing `title` separately from `messageBody` (the text residents receive). The dashboard resolves map selection, `targetHazards`, and `targetLandTypes` against barangays and sends the resulting `targetBarangayIds`; active filters intersect, while multiple values within each classification filter match any selected value. Empty filters target the whole municipality. The server stores the selected classifications and uses the resolved IDs to select recipients. Only opted-in Messenger residents with a recorded inbound message are eligible.
- `GET /broadcasts/advisories` (alias `/broadcasts/advisories/recent`): the five most recently sent advisories, newest first, as `broadcastSummarySchema`. Each carries `deliveries`, its `BroadcastDelivery` count per status. Needs a responder or admin.
- `GET /broadcasts/:id` (responders and admins): one sent advisory with its sender, target barangays and hazard/land-type filters, every delivery's resident, barangay, channel, status and sent time, plus delivery counts by status. Returns 404 when no sent advisory has that ID and 400 for an invalid ID.

## Dashboard

- `/dashboard/broadcasts`: compose an advisory and list recent ones.
- `/dashboard/broadcasts/:broadcastId`: advisory message, sender, sent time, selected target, delivery counts, and a delivery table searchable by resident and filterable by status.
- `/dashboard` (home): `RecentBroadcasts` lists the recent advisories with their nonzero delivery counts; each opens its page.
