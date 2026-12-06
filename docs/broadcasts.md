# Broadcasts

Lets responders send advisories to residents and track delivery (EP5).

- API: `apps/api/src/broadcasts/`
- Web: `apps/web/src/features/broadcasts/`
- Schemas: `packages/shared/src/broadcasts/`

## Endpoints

- `POST /broadcasts/advisories` (responders and admins): creates and sends an advisory, storing `title` separately from `messageBody` (the text residents receive). `targetBarangayIds` optionally narrows by map-selected barangays; `targetHazards` and `targetLandTypes` optionally narrow by the barangay database's hazard classifications and coastal/upland flags. Active filters intersect, while multiple values within each classification filter match any selected value. Empty filters target the whole municipality. Only opted-in Messenger residents with a recorded inbound message are eligible.
- `GET /broadcasts/advisories` (alias `/broadcasts/advisories/recent`): the five most recently sent advisories, newest first, as `broadcastSummarySchema`. Each carries `deliveries`, its `BroadcastDelivery` count per status. Needs a responder or admin.
- `GET /broadcasts/:id` (responders and admins): one sent advisory and its delivery counts. Returns 404 when no sent advisory has that ID and 400 for an invalid ID.

## Dashboard

- `/dashboard/broadcasts`: compose an advisory and list recent ones.
- `/dashboard/broadcasts/:broadcastId`: advisory message, sender, sent time, and counts by delivery status.
- `/dashboard` (home): `RecentBroadcasts` lists the recent advisories with their nonzero delivery counts; each opens its page.
