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

/** `sitemap.xml` listing only the public pages, at absolute URLs. */
export function buildSitemap(pages: PublicPage[], siteUrl: string) {
  const urls = pages
    .map(({ path }) => `  <url>\n    <loc>${siteUrl}${path}</loc>\n  </url>`)
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n');
}
