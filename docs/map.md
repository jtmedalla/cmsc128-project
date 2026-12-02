# Map

Incident map pins and, later, the heatmap (EP7).

- API: `apps/api/src/map/` (empty; pins read the triage feed)
- Web: `apps/web/src/features/map/`

## Dashboard

- `/dashboard/map`: pins from `reportQueries.feed()`, filtered by type, severity, status and date. Loaded lazily (NFR9).
- `/dashboard` (home): `OpenReportsMinimap` pins open reports and links to the full map. It frames every pin, keeps scroll zoom off so the page scrolls past it, and shows the map credits under the map so they never cover pins.

Both maps draw pins with `ReportPins` and the colors with `SeverityLegend`.

## Facilities

`/dashboard/map` also pins emergency facilities (#187): MDRRMO, barangay halls, police, fire, health offices and evacuation centers. Each is a square with its kind's letter (`M B P F H E`), outlined and lettered in the kind's `--facility-*` color on a tint of it ([brand.md](specs/brand.md#facility-colors) explains the colors). Only incident pins are solid, so the two never read alike. Facility markers sit at `z-0` and incident markers at `z-1` (focused `z-10`, popups `z-20`), so incidents stay on top whenever a kind is toggled on. The "Show on map" legend has a checkbox per kind that has facilities, with its count; barangay halls start shown. A facility's popup shows its name, kind, barangay, contact number when known, and its OpenStreetMap link.

The list is `FACILITIES` in `apps/web/src/features/map/lib/facilities.ts`, edited by hand. Each entry keeps one source: an OpenStreetMap element (`osm:w123`, ODbL) or entry n of MDRRMO's list (`mdrrmo:1`). To add one, append an entry with its barangay spelled as in the barangay table; `facilities.test.ts` checks it lies inside Miagao and its source is unique. The home minimap shows reports only.

### Not mapped yet

The list is partial, so a missing pin doesn't mean there's no facility nearby. MDRRMO's office comes from its own listing (`mdrrmo:1`); the rest is from OpenStreetMap, which lacks:

- **Evacuation centers:** none mapped.
- **Barangay health stations:** none added; only the Miagao Health Center (RHU) is mapped.
- **Barangay halls:** 108 of 119 missing: Agdum, Awang, Bacauan, Bacolod, Bagumbayan, Banbanan, Banga, Banuyao, Baraclayan, Bariri, Baybay Sur, Belen, Bolho, Bolocaue, Buenavista Norte, Buenavista Sur, Bugtong Naulid, Cabalaunan, Cabangcalan, Cabunotan, Cadoldolan, Cagbang, Caitib, Calagtangan, Calampitao, Cavite, Cawayanan, Cubay, Cubay Ubos, Dalije, Dawog, Dingle, Durog, Frantilla, Fundacion, Gines, Guibongan, Igbita, Igbugo, Igcabidio, Igcabito-on, Igcatambor, Igdalaquit, Igdulaca, Igpajo, Igpandan, Igpuro, Igpuro-Bariri, Igsoligue, Igtuba, Ilog-ilog, Indag-an, Kirayan Norte, Kirayan Sur, Kirayan Tacas, Lacadon, La Consolacion, Lumangan, Mabayan, Maduyo, Malagyan, Mambatad, Maninila, Maricolcol, Matalngon, Mat-y, Naclub, Nam-o Norte, Nam-o Sur, Narat-an, Narorogan, Naulid, Olango, Ongyod, Onop, Oya-oy, Oyungan, Paro-on, Potrido, Pudpud, Pungtod Monteclaro, Pungtod Naulid, Sag-on, San Fernando, San Jose, Sapa, Saring, Sibucao, Taal, Tabunacan, Tacas, Tambong, Tan-agan, Tatoy, Ticdalan, Tig-amaga, Tig-Apog-Apog, Tigbagacay, Tiglawa, Tigmalapad, Tigmarabo, To-og, Tugura-ao, Tumagboc, Ubos Ilawod, Ubos Ilaya, Valencia, Wayang.

Add each from MDRRMO's list as `mdrrmo:<n>` and remove it from this list.

Map depends on triage, never the reverse. Spatial queries (heatmap aggregation, GeoJSON pins) belong here, not in triage.
