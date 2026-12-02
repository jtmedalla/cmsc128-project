/**
 * Emergency facilities shown on the responders' map. Edit by hand; each entry
 * keeps one source:
 * - `osm:<n|w|r><id>`: an OpenStreetMap node, way or relation, checkable at
 *   openstreetmap.org. © OpenStreetMap contributors, ODbL 1.0. Found through
 *   Nominatim on 2026-11-30 and Overpass (amenity=townhall) on 2026-12-02,
 *   each checked to lie inside a Miagao barangay boundary.
 * - `mdrrmo:<n>`: entry n of MDRRMO Miagao's own list, numbered from 1.
 *
 * Names are tidied; a hall is named after its barangay, including unnamed OSM
 * townhalls. Other unnamed points, private clinics and OSM "shelter" points
 * (often waiting sheds) are left out. OSM has no evacuation center in Miagao
 * yet; add them from MDRRMO's list. Alimodias's hall lies inside Olango's
 * boundary; confirm locally.
 */

/**
 * Facility kinds in legend order, with their marker's letter and color. Colors
 * are the `--facility-*` theme tokens (index.css, brand.md), drawn as outline
 * and letter on a tint, so only incident pins are solid color.
 */
export const FACILITY_KINDS = {
  mdrrmo: {
    label: 'MDRRMO',
    one: 'MDRRMO office',
    letter: 'M',
    color:
      'border-facility-mdrrmo bg-facility-mdrrmo-tint text-facility-mdrrmo-foreground',
  },
  'barangay-hall': {
    label: 'Barangay halls',
    one: 'Barangay hall',
    letter: 'B',
    color:
      'border-facility-hall bg-facility-hall-tint text-facility-hall-foreground',
  },
  police: {
    label: 'Police stations',
    one: 'Police station',
    letter: 'P',
    color:
      'border-facility-police bg-facility-police-tint text-facility-police-foreground',
  },
  fire: {
    label: 'Fire stations',
    one: 'Fire station',
    letter: 'F',
    color:
      'border-facility-fire bg-facility-fire-tint text-facility-fire-foreground',
  },
  health: {
    label: 'Health offices',
    one: 'Health office',
    letter: 'H',
    color:
      'border-facility-health bg-facility-health-tint text-facility-health-foreground',
  },
  evacuation: {
    label: 'Evacuation centers',
    one: 'Evacuation center',
    letter: 'E',
    color:
      'border-facility-evacuation bg-facility-evacuation-tint text-facility-evacuation-foreground',
  },
} as const;

export type FacilityKind = keyof typeof FACILITY_KINDS;

/** Kinds shown when the map opens. */
export const DEFAULT_FACILITY_KINDS: FacilityKind[] = ['barangay-hall'];

export type Facility = {
  kind: FacilityKind;
  name: string;
  lng: number;
  lat: number;
  /** Barangay name as in the barangay table. */
  barangay: string;
  contactNumber?: string;
  /** `osm:<n|w|r><id>` or `mdrrmo:<n>`; unique, so it doubles as the React key. */
  source: string;
};

export const FACILITIES: Facility[] = [
  /* Location from the office's own Google Maps listing, given by the team. */
  {
    kind: 'mdrrmo',
    name: 'Miagao MDRRM Emergency Operation Center',
    lng: 122.2445867,
    lat: 10.6435117,
    barangay: 'Igtuba',
    source: 'mdrrmo:1',
  },
  {
    kind: 'police',
    name: 'Miagao Municipal Police Office',
    lng: 122.234808,
    lat: 10.640787,
    barangay: 'Baybay Sur',
    source: 'osm:w298340136',
  },
  {
    kind: 'fire',
    name: 'Miagao Municipal Fire Station',
    lng: 122.234924,
    lat: 10.640859,
    barangay: 'Baybay Sur',
    source: 'osm:w298340135',
  },
  {
    kind: 'health',
    name: 'Miagao Health Center',
    lng: 122.235105,
    lat: 10.640516,
    barangay: 'Baybay Sur',
    source: 'osm:w298135417',
  },
  {
    kind: 'barangay-hall',
    name: 'Aguiauan Barangay Hall',
    lng: 122.207406,
    lat: 10.679897,
    barangay: 'Aguiauan',
    source: 'osm:w661058362',
  },
  {
    kind: 'barangay-hall',
    name: 'Alimodias Barangay Hall',
    lng: 122.148378,
    lat: 10.702099,
    barangay: 'Alimodias',
    source: 'osm:w642782037',
  },
  {
    kind: 'barangay-hall',
    name: 'Bangladan Barangay Hall',
    lng: 122.261899,
    lat: 10.678466,
    barangay: 'Bangladan',
    source: 'osm:w810317327',
  },
  {
    kind: 'barangay-hall',
    name: 'Baybay Norte Barangay Hall',
    lng: 122.237705,
    lat: 10.638556,
    barangay: 'Baybay Norte',
    source: 'osm:w1472538931',
  },
  {
    kind: 'barangay-hall',
    name: 'Bugtong Lumangan Barangay Hall',
    lng: 122.202298,
    lat: 10.664542,
    barangay: 'Bugtong Lumangan',
    source: 'osm:w661058356',
  },
  {
    kind: 'barangay-hall',
    name: 'Damilisan Barangay Hall',
    lng: 122.197827,
    lat: 10.632387,
    barangay: 'Damilisan',
    source: 'osm:w1527427530',
  },
  {
    kind: 'barangay-hall',
    name: 'Diday Barangay Hall',
    lng: 122.198471,
    lat: 10.669225,
    barangay: 'Diday',
    source: 'osm:w661058354',
  },
  {
    kind: 'barangay-hall',
    name: 'Lanutan Barangay Hall',
    lng: 122.18225,
    lat: 10.622041,
    barangay: 'Lanutan',
    source: 'osm:w299029252',
  },
  {
    kind: 'barangay-hall',
    name: 'Maringyan Barangay Hall',
    lng: 122.178618,
    lat: 10.621686,
    barangay: 'Maringyan',
    source: 'osm:w299029250',
  },
  {
    kind: 'barangay-hall',
    name: 'Palaca Barangay Hall',
    lng: 122.208421,
    lat: 10.63912,
    barangay: 'Palaca',
    source: 'osm:w1359781197',
  },
  {
    kind: 'barangay-hall',
    name: 'San Rafael Barangay Hall',
    lng: 122.175106,
    lat: 10.617698,
    barangay: 'San Rafael',
    source: 'osm:w299029254',
  },
];

/** The facility's OpenStreetMap page, or null when it isn't from OSM. */
export function osmUrl(source: string): string | null {
  const match = /^osm:([nwr])(\d+)$/.exec(source);
  if (!match) return null;
  const type = { n: 'node', w: 'way', r: 'relation' }[
    match[1] as 'n' | 'w' | 'r'
  ];
  return `https://www.openstreetmap.org/${type}/${match[2]}`;
}
