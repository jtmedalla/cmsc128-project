# Geo

Shared location lookup for intake and broadcast targeting.

- API: `apps/api/src/geo/`
- Web: `apps/web/src/features/geo/` (no screens; the location picker and `geoQueries`)
- Schemas: `packages/shared/src/geo/`
- Barangay data: `apps/api/scripts/build-barangays.py`, seeded by migration

## Barangays

`GET /geo/barangays` returns all 119 with centroid, boundary and targeting flags, publicly, since the `/report` form needs them.

`PATCH /geo/barangays/:id` sets `isCoastal`, `isUpland` and `hazards` (all three required); admin only. Names and boundaries change only through migrations. Lookups read the new values right away.

Import `GeoModule` and inject `BarangayService`:

- `findByName(name)`: matches names as residents write them, ignoring case, accents, punctuation, "Brgy." and "(Pob.)"
- `findIn(text)`: the one barangay a free-text place names ("malapit sa chapel sa Tacass"), or null for none or several. A name counts exact or with a single typo (`damerau-levenshtein`, so a swapped pair of letters is one). No two names are within two edits, so one typo can't pick the wrong barangay. Names and words under 5 letters match only exactly ("taas", high, is one edit from Tacas), a name inside a longer one doesn't count ("Tacas" in "Tacas Norte"), and `COMMON_WORDS` such as "sapa" (creek) count only after a prefix ("Brgy. Sapa")
- `mentionedIn(text)`: every barangay a text names, by the same rules as `findIn`; use it to check that a text names a given barangay
- `findContaining(point)`: the barangay covering a point, or null outside Miagao

## Geocoding

`GeocodingService.geocode(text)` resolves free text to a point and its barangay through Nominatim, searching only within Miagao. It returns null when nothing matches or Nominatim fails.

`GeocodingService.reverse(point)` names the place at a point: `label` is the first two parts of Nominatim's address ("Santillan Street, Tacas"), or null when it finds nothing or fails, and `barangay` comes from `findContaining`.

`GET /geo/geocode?q=` (404 when nothing matches) and `GET /geo/reverse?lat=&lng=` expose both publicly, with the barangay trimmed to `{ id, name }`; the location picker on the dashboard and `/report` uses them. They're rate limited per IP (60 a minute, 600 an hour) to protect Nominatim's shared quota.

The public instance allows 1 request per second, so requests queue one at a time. Searches and reverse lookups share the queue. Results, including misses, are cached in memory for the life of the process; failures are not. Point `NOMINATIM_URL` at another instance to lift the limit.

## Resolving a place

`resolvePlace(text, options, { barangays, geocoding })` (`geo/place.ts`) turns a place a resident wrote into `{ barangayId, named, locationText, location }`, so every flow reads places the same way:

1. A barangay named in the text (`findIn`) wins. With `written`, such as a classifier's reading of the place, a barangay found there counts only if `text`, the resident's own words, names it too (`mentionedIn`).
2. Otherwise `within`, such as the report's current barangay, so "sa may church" stays where it was.
3. Otherwise the barangay the geocoded `place` falls in, unless the text names a barangay the resident didn't write.

The point is kept only inside the resulting barangay, since a landmark alone can geocode to a namesake in another one. A text resolving to no barangay is the caller's to handle: intake asks again, the profile asks for the barangay.

Chat intake resolves a location typed by the resident with `findByName`, then `geocode`, and a place its classifier reads with `findIn`, kept only if `mentionedIn` finds the same barangay in the resident's message, then `geocode` (see [intake.md](intake.md#location)).

## Location picker

`LocationPicker` edits a `LocationValue` (`{ text, point, barangayId }`, each unknown until set; start from `emptyLocation`): a location field over a map, plus a barangay select with `withBarangay`. It keeps all three in sync itself:

- Searching the text (Enter or the search button) pins the place and selects its barangay.
- Clicking the map, dragging the pin or the map's "my location" button pins that point, names its place and selects its barangay.
- Choosing a barangay in its combobox pins its centroid and names it in the text.

Only the latest pin's lookup is applied, so a quick second click doesn't get the first one's answer.
