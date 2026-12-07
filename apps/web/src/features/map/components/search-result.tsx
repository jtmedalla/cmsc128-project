import { MapPin } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import {
  MapGeoJSON,
  MapMarker,
  MarkerContent,
  useMap,
} from '@/components/ui/map';
import { FitBounds } from '@/features/geo';
import type { SearchResult as Result } from './map-search';

/** Zoom for a searched point, about street level. */
const PLACE_ZOOM = 16;

/* --primary per theme; MapLibre paint can't read CSS variables. */
const OUTLINE_COLOR = { light: '#233052', dark: '#9eabc9' };

/**
 * Marks a search result: a barangay is outlined and framed; a place gets a
 * navy teardrop pin, above incident pins, and the map flies to it.
 */
export function SearchResult({ result }: { result: Result }) {
  return result.kind === 'barangay' ? (
    <BarangayOutline result={result} />
  ) : (
    <PlacePin result={result} />
  );
}

/* A dashed outline around the barangay, framed by its bounds. */
function BarangayOutline({
  result: { barangay },
}: {
  result: Extract<Result, { kind: 'barangay' }>;
}) {
  const { resolvedTheme } = useMap();
  const features = useMemo(
    () =>
      barangay.boundary
        ? [
            {
              type: 'Feature' as const,
              geometry: barangay.boundary,
              properties: {},
            },
          ]
        : [],
    [barangay.boundary],
  );
  return (
    <>
      <MapGeoJSON
        id="search-result"
        data={{ type: 'FeatureCollection', features }}
        fillPaint={false}
        linePaint={{
          'line-color': OUTLINE_COLOR[resolvedTheme],
          'line-width': 3,
          'line-dasharray': [2, 1],
        }}
      />
      <FitBounds features={features} />
    </>
  );
}

/* The teardrop pin, larger than incident pins, its tip on the place. */
function PlacePin({
  result: { place },
}: {
  result: Extract<Result, { kind: 'place' }>;
}) {
  const { map, isLoaded } = useMap();
  const { lng, lat } = place.point;
  useEffect(() => {
    if (map && isLoaded) map.flyTo({ center: [lng, lat], zoom: PLACE_ZOOM });
  }, [map, isLoaded, lng, lat]);
  return (
    <MapMarker longitude={lng} latitude={lat} anchor="bottom" className="z-10">
      <MarkerContent className="cursor-default">
        <MapPin
          role="img"
          aria-label={`Search result: ${place.label}`}
          className="size-11 fill-primary text-background drop-shadow-md"
          strokeWidth={1.5}
        />
      </MarkerContent>
    </MapMarker>
  );
}
