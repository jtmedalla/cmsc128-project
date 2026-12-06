import type { GeoPoint } from '@repo/shared';
import type { BarangayService } from './barangay.service.js';
import type { GeocodingService } from './geocoding.service.js';

/** Where a resident's text puts a place. */
export interface ResolvedPlace {
  /** The barangay the text names, else `within`, else the point's; or null. */
  barangayId: string | null;
  /** True when the resident's own words name the barangay. */
  named: boolean;
  /** The place as written, or null when there's none. */
  locationText: string | null;
  /** The geocoded point, kept only inside the barangay. */
  location: GeoPoint | null;
}

export interface PlaceOptions {
  /**
   * Where to look for a barangay name; defaults to `text`. One found here
   * counts only if `text` names it too, since a classifier can reword a place.
   */
  written?: string | null;
  /** The place to save and geocode; defaults to `text`. Null skips geocoding. */
  place?: string | null;
  /** The barangay a place that names none is in, such as the report's. */
  within?: string | null;
}

export interface PlaceDeps {
  barangays: Pick<BarangayService, 'findIn' | 'mentionedIn'>;
  geocoding: Pick<GeocodingService, 'geocode'>;
}

/**
 * Resolves a place a resident wrote, the same way wherever MIGO asks for one.
 * A barangay the resident names wins; otherwise `within`; otherwise the
 * barangay the geocoded point falls in, unless the text names a barangay the
 * resident didn't write. The point is kept only inside the barangay, since a
 * landmark ("church") can geocode to a namesake elsewhere. Callers decide
 * what to do when it resolves to no barangay.
 */
export async function resolvePlace(
  text: string,
  { written = text, place = text, within = null }: PlaceOptions,
  { barangays, geocoding }: PlaceDeps,
): Promise<ResolvedPlace> {
  const found = written ? await barangays.findIn(written) : null;
  // `findIn(text)` only finds what `text` names, so skip rechecking it.
  const named =
    found &&
    (written === text ||
      (await barangays.mentionedIn(text)).some((b) => b.id === found.id))
      ? found
      : null;
  const geocoded = place ? await geocoding.geocode(place) : null;

  let barangayId = named?.id ?? within ?? null;
  let location: GeoPoint | null = null;
  if (barangayId) {
    if (geocoded?.barangay?.id === barangayId) location = geocoded.point;
  } else if (!found && geocoded?.barangay) {
    barangayId = geocoded.barangay.id;
    location = geocoded.point;
  }
  return { barangayId, named: !!named, locationText: place || null, location };
}
