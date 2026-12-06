import { type PublicPage, PRIVATE_PATHS } from './site';

/** `robots.txt` for the built site. Private paths stay out of every index. */
export function buildRobots(siteUrl: string) {
  return [
    'User-agent: *',
    'Allow: /',
    ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}

/**
 * `sitemap.xml` listing only the public pages, at absolute URLs. `extraPaths`
 * are dynamic public pages, such as published advisories.
 */
export function buildSitemap(
  pages: PublicPage[],
  siteUrl: string,
  extraPaths: string[] = [],
) {
  const paths = [...new Set([...pages.map(({ path }) => path), ...extraPaths])];
  const urls = paths
    .map((path) => `  <url>\n    <loc>${siteUrl}${path}</loc>\n  </url>`)
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}

const ADVISORY_PAGE_TIMEOUT_MS = 5000;
const MAX_ADVISORY_PAGES = 100;

interface AdvisoryPageBody {
  items?: unknown;
  pageSize?: unknown;
  total?: unknown;
}

/**
 * Every published advisory's path, fetched from the API at build time. A
 * failure is the caller's to handle: a local build without the API still has
 * to produce a sitemap for the static pages.
 */
export async function fetchAdvisoryPaths(apiUrl: string): Promise<string[]> {
  const paths: string[] = [];

  for (let page = 1; page <= MAX_ADVISORY_PAGES; page++) {
    const response = await fetch(`${apiUrl}/advisories?page=${page}`, {
      signal: AbortSignal.timeout(ADVISORY_PAGE_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(
        `GET /advisories?page=${page} returned ${response.status}`,
      );
    }

    const body = (await response.json()) as AdvisoryPageBody;
    if (!Array.isArray(body.items)) {
      throw new Error('GET /advisories returned no items array');
    }

    for (const item of body.items) {
      const id = (item as { id?: unknown } | null)?.id;
      if (typeof id === 'string') paths.push(`/advisories/${id}`);
    }

    const pageSize =
      typeof body.pageSize === 'number' && body.pageSize > 0
        ? body.pageSize
        : 10;
    const total = typeof body.total === 'number' ? body.total : 0;
    if (body.items.length === 0 || page * pageSize >= total) break;
  }

  return paths;
}
