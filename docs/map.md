# Map

Incident map pins and, later, the heatmap (EP7).

- API: `apps/api/src/map/` (empty; pins read the triage feed)
- Web: `apps/web/src/features/map/`

## Dashboard

- `/dashboard/map`: pins from `reportQueries.feed()`, filtered by type, severity, status and date. Loaded lazily (NFR9).
- `/dashboard` (home): `OpenReportsMinimap` pins open reports and links to the full map. It frames every pin, keeps scroll zoom off so the page scrolls past it, and shows the map credits under the map so they never cover pins.

Both maps draw pins with `ReportPins` and the colors with `SeverityLegend`.

## Facilities

`/dashboard/map` also pins emergency facilities (#187): MDRRMO, barangay halls, police, fire, health offices and evacuation centers. Each is a square with its kind's letter (`M B P F H E`), outlined and lettered in the kind's `--facility-*` color on a tint of it (slate, purple, indigo, pink, teal, green; see [brand.md](specs/brand.md#facility-colors) for why). The colors avoid the severity colors and only incident pins are solid, so the two never read alike; incident pins draw above facilities. The "Show on map" legend has a checkbox per kind that has facilities, with its count; barangay halls start shown. A facility's popup shows its name, kind, barangay, contact number when known, and its OpenStreetMap link.

The list is `FACILITIES` in `apps/web/src/features/map/lib/facilities.ts`, edited by hand. Each entry keeps one source: an OpenStreetMap element (`osm:w123`, ODbL) or MDRRMO's list (`mdrrmo`). To add one, append an entry with its barangay spelled as in the barangay table; `facilities.test.ts` checks it lies inside Miagao and its source is unique. The home minimap shows reports only.

Map depends on triage, never the reverse. Spatial queries (heatmap aggregation, GeoJSON pins) belong here, not in triage.
