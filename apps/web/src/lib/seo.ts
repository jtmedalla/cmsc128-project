import type { PublicAdvisory } from '@repo/shared';
import { advisoryMetadata, PUBLIC_PAGES } from './site';

/** Canonical origin for the current deployment; set `VITE_SITE_URL` in CI. */
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ?? 'http://localhost:5173'
).replace(/\/+$/, '');

/** Absolute URL for a public path, used by canonical and `og:url` tags. */
export function canonicalUrl(path: string) {
  return `${SITE_URL}${path}`;
}

/** Route head tags for a page with known title, description and path. */
function publicHead({
  path,
  title,
  description,
}: {
  path: string;
  title: string;
  description: string;
}) {
  const url = canonicalUrl(path);
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
    ],
    links: [{ rel: 'canonical', href: url }],
  };
}

/**
 * Route head tags for a public page. The static tags in `index.html` are the
 * same values (and are removed once the app boots), so crawlers that don't run
 * JS still get a sensible preview.
 */
export function pageHead(path: string) {
  const page = PUBLIC_PAGES.find((entry) => entry.path === path);
  if (!page) throw new Error(`No SEO metadata for public page: ${path}`);
  return publicHead(page);
}

/** Head tags for a published advisory, whose title and message come from the API. */
export function advisoryHead(
  advisory: Pick<PublicAdvisory, 'id' | 'title' | 'messageBody'>,
) {
  return publicHead(advisoryMetadata(advisory));
}

/** Head tags for a page that must stay out of search indexes. */
export function noindexHead(title: string) {
  return {
    meta: [{ title }, { name: 'robots', content: 'noindex, nofollow' }],
  };
}
