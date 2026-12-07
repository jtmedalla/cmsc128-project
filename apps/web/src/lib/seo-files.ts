import { advisoryMetadata, type PublicPage, PRIVATE_PATHS } from './site';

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

const ADVISORY_PAGE_TIMEOUT_MS = 15_000;
const ADVISORY_FETCH_ATTEMPTS = 2;
const MAX_ADVISORY_PAGES = 100;

interface AdvisoryPageBody {
  items?: unknown;
  pageSize?: unknown;
  total?: unknown;
}

interface AdvisoryPage extends AdvisoryPageBody {
  items: unknown[];
}

/** The fields the sitemap and prerendered HTML need from a published advisory. */
export interface PublishedAdvisory {
  id: string;
  title: string | null;
  messageBody: string;
}

function toPublishedAdvisory(item: unknown): PublishedAdvisory | null {
  if (typeof item !== 'object' || item === null) return null;
  const { id, title, messageBody } = item as Record<string, unknown>;
  if (typeof id !== 'string' || typeof messageBody !== 'string') return null;
  return {
    id,
    title: typeof title === 'string' ? title : null,
    messageBody,
  };
}

/**
 * One API page. A Render free instance can still be waking when the web build
 * runs, so a timeout gets one more attempt before the caller falls back.
 */
async function fetchAdvisoryPage(
  apiUrl: string,
  page: number,
): Promise<AdvisoryPage> {
  const url = `${apiUrl}/advisories?page=${page}`;
  let lastError: unknown;

  for (let attempt = 1; attempt <= ADVISORY_FETCH_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(ADVISORY_PAGE_TIMEOUT_MS),
      });
      if (!response.ok) {
        lastError = new Error(`GET ${url} returned ${response.status}`);
        continue;
      }

      const body = (await response.json()) as AdvisoryPage;
      if (!Array.isArray(body.items)) {
        throw new Error('GET /advisories returned no items array');
      }
      return body;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

/**
 * Every published advisory's metadata, fetched from the API at build time. A
 * failure is the caller's to handle: a local build without the API still has
 * to produce the static crawler files.
 */
export async function fetchPublishedAdvisories(
  apiUrl: string,
): Promise<PublishedAdvisory[]> {
  const advisories: PublishedAdvisory[] = [];

  for (let page = 1; page <= MAX_ADVISORY_PAGES; page++) {
    const body = await fetchAdvisoryPage(apiUrl, page);

    for (const item of body.items) {
      const advisory = toPublishedAdvisory(item);
      if (advisory) advisories.push(advisory);
    }

    const pageSize =
      typeof body.pageSize === 'number' && body.pageSize > 0
        ? body.pageSize
        : 10;
    const total = typeof body.total === 'number' ? body.total : 0;
    if (body.items.length === 0 || page * pageSize >= total) break;
  }

  return advisories;
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * A copy of `index.html` whose static head tags describe one advisory, so
 * crawlers that don't run JS see its link preview. The tags keep
 * `data-seo-default`, so `main.tsx` still removes them before mounting.
 */
export function buildAdvisoryHtml(
  indexHtml: string,
  advisory: PublishedAdvisory,
  siteUrl: string,
) {
  const { path, title, description } = advisoryMetadata(advisory);
  const url = `${siteUrl}${path}`;
  const contentByTag: Record<string, string> = {
    description,
    'og:title': title,
    'og:description': description,
    'og:url': url,
    'twitter:title': title,
    'twitter:description': description,
  };

  let html = indexHtml.replace(
    /<title\b[^>]*\bdata-seo-default\b[^>]*>[\s\S]*?<\/title>/,
    `<title data-seo-default>${escapeHtml(title)}</title>`,
  );

  html = html.replace(/<meta\b[^>]*\bdata-seo-default\b[^>]*\/?>/g, (tag) => {
    const key = tag.match(/\b(?:name|property)="([^"]+)"/)?.[1];
    const content = key ? contentByTag[key] : undefined;
    return content === undefined
      ? tag
      : tag.replace(/\bcontent="[^"]*"/, `content="${escapeHtml(content)}"`);
  });

  return html.replace(
    '</head>',
    `    <link data-seo-default rel="canonical" href="${escapeHtml(url)}" />\n` +
      `    <meta data-seo-default property="og:url" content="${escapeHtml(url)}" />\n` +
      '  </head>',
  );
}
