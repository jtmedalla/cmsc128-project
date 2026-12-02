import { MapMarker, MarkerContent } from '@/components/ui/map';
import { FACILITIES, type FacilityKind } from '../lib/facilities';
import { FacilityPin } from './facility-pin';
import { FacilityPopup } from './facility-popup';

/** A pin with a popup for each facility of the shown `kinds`. */
export function FacilityPins({ kinds }: { kinds: FacilityKind[] }) {
  return FACILITIES.filter((facility) => kinds.includes(facility.kind)).map(
    (facility) => (
      <MapMarker
        key={facility.source}
        longitude={facility.lng}
        latitude={facility.lat}
        className="z-0"
      >
        <MarkerContent>
          <FacilityPin kind={facility.kind} name={facility.name} />
        </MarkerContent>
        <FacilityPopup facility={facility} />
      </MapMarker>
    ),
  );
}
