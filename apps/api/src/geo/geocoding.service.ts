import { Injectable, Logger } from '@nestjs/common';
import { APP_NAME, type Barangay, type GeoPoint } from '@repo/shared';
import { z } from 'zod';
import { env } from '../config/env.js';
import { BarangayService } from './barangay.service.js';

/** Miagao's extent with a small margin, as left,top,right,bottom. */
const MIAGAO_VIEWBOX = '122.09,10.76,122.28,10.60';

// Nominatim's usage policy: at most 1 request per second, identify the app,
// and cache results.
const MIN_INTERVAL_MS = 1000;
const TIMEOUT_MS = 5000;
const CACHE_SIZE = 1000;
const USER_AGENT = `${APP_NAME} (MDRRMO Miagao incident intake; ${env.WEB_URL})`;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Places a search lists, enough to choose from without a long list. */
const SEARCH_LIMIT = 5;

const searchResponse = z.array(
  z.object({
    lat: z.coerce.number(),
    lon: z.coerce.number(),
    display_name: z.string(),
  }),
);

// Nominatim answers 200 with `error` when no place is near the point.
const reverseResponse = z.object({
  display_name: z.string().optional(),
});

/** Places a reverse lookup can name: ~1 m apart at 5 decimals. */
const roundCoord = (value: number) => value.toFixed(5);

export interface GeocodeResult {
  point: GeoPoint;
  barangay: Barangay | null;
}

export interface PlaceResult extends GeocodeResult {
  /** The first three address parts, e.g. "Miag-ao Church, Zulueta Avenue, Bolho". */
  label: string;
}

export interface ReverseGeocodeResult {
  /** The nearest place's first two address parts, e.g. "Santillan Street, Tacas"; null if none. */
  label: string | null;
  barangay: Barangay | null;
}

/** Geocodes free-text locations within Miagao through Nominatim. */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly cache = new Map<string, Promise<unknown>>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly barangays: BarangayService) {}

  /** The best match; null when Nominatim finds nothing in Miagao or fails. */
  async geocode(text: string): Promise<GeocodeResult | null> {
    const [first] = (await this.search(text)) ?? [];
    return first ? { point: first.point, barangay: first.barangay } : null;
  }

  /**
   * Places in Miagao matching `text`, best first, each with its barangay.
   * Hits outside every barangay are dropped. Empty when nothing matches; null
   * when Nominatim fails.
   */
  async search(text: string): Promise<PlaceResult[] | null> {
    const query = text.trim().toLowerCase().replace(/\s+/g, ' ');
    const hits = await this.cached(`search:${query}`, 'search', () =>
      this.request(query),
    );
    if (!hits) return null;
    const places = await Promise.all(
      hits.map(async ({ label, point }) => ({
        label,
        point,
        barangay: await this.barangays.findContaining(point),
      })),
    );
    // The viewbox is a rectangle, so it also covers parts of neighboring towns.
    return places.filter((place) => place.barangay !== null);
  }

  /**
   * Names the place at `point` through Nominatim; the barangay comes from our
   * boundaries. The label is null when Nominatim finds nothing or fails.
   */
  async reverse(point: GeoPoint): Promise<ReverseGeocodeResult> {
    const [label, barangay] = await Promise.all([
      this.lookup(point),
      this.barangays.findContaining(point),
    ]);
    return { label, barangay };
  }

  private lookup({ lng, lat }: GeoPoint) {
    const key = `reverse:${roundCoord(lat)},${roundCoord(lng)}`;
    return this.cached(key, 'reverse', () => this.requestReverse(lng, lat));
  }

  /** Runs `fn` once per key through the throttle; null when it fails. */
  private cached<T>(
    key: string,
    kind: string,
    fn: () => Promise<T | null>,
  ): Promise<T | null> {
    const cached = this.cache.get(key) as Promise<T | null> | undefined;
    if (cached) {
      // Re-insert so eviction drops the least recently used query.
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }

    const result = this.throttle(fn).catch((error: unknown) => {
      // Failures aren't cached, so the next ask retries.
      this.cache.delete(key);
      this.logger.warn(`Nominatim ${kind} failed: ${String(error)}`);
      return null;
    });
    this.cache.set(key, result);
    if (this.cache.size > CACHE_SIZE) {
      this.cache.delete(this.cache.keys().next().value!);
    }
    return result;
  }

  /** Runs requests one at a time, at least MIN_INTERVAL_MS apart. */
  private throttle<T>(fn: () => Promise<T>) {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => {}).then(() => sleep(MIN_INTERVAL_MS));
    return run;
  }

  private async request(query: string) {
    const url = new URL('/search', env.NOMINATIM_URL);
    url.search = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      limit: String(SEARCH_LIMIT),
      countrycodes: 'ph',
      viewbox: MIAGAO_VIEWBOX,
      bounded: '1',
    }).toString();
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return searchResponse.parse(await res.json()).map((hit) => ({
      label: hit.display_name.split(', ').slice(0, 3).join(', '),
      point: { lng: hit.lon, lat: hit.lat } satisfies GeoPoint,
    }));
  }

  private async requestReverse(lng: number, lat: number) {
    const url = new URL('/reverse', env.NOMINATIM_URL);
    url.search = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      zoom: '17',
    }).toString();
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { display_name } = reverseResponse.parse(await res.json());
    return display_name?.split(', ').slice(0, 2).join(', ') || null;
  }
}
