import { describe, expect, it } from 'vitest';
import { buildRobots, buildSitemap } from './seo-files';
import { PRIVATE_PATHS, PUBLIC_PAGES } from './site';

describe('buildRobots', () => {
  it('disallows the private paths and points to the sitemap', () => {
    const robots = buildRobots('https://migo.example');

    for (const path of PRIVATE_PATHS) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
    expect(robots).toContain('Sitemap: https://migo.example/sitemap.xml');
  });
});

describe('buildSitemap', () => {
  it('lists every public page at an absolute URL', () => {
    const sitemap = buildSitemap(PUBLIC_PAGES, 'https://migo.example');

    for (const { path } of PUBLIC_PAGES) {
      expect(sitemap).toContain(`<loc>https://migo.example${path}</loc>`);
    }
  });

  it('leaves the private paths out', () => {
    const sitemap = buildSitemap(PUBLIC_PAGES, 'https://migo.example');

    for (const path of PRIVATE_PATHS) {
      expect(sitemap).not.toContain(`migo.example${path}<`);
    }
  });
});
