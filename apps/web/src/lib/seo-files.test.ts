import { describe, expect, it, vi } from 'vitest';
import { buildRobots, buildSitemap, fetchAdvisoryPaths } from './seo-files';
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

  it('adds dynamic public pages', () => {
    const sitemap = buildSitemap(PUBLIC_PAGES, 'https://migo.example', [
      '/advisories/0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b',
    ]);

    expect(sitemap).toContain(
      '<loc>https://migo.example/advisories/0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b</loc>',
    );
  });
});

describe('fetchAdvisoryPaths', () => {
  it('pages through the published advisories', async () => {
    const firstId = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
    const secondId = '1b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              String(url).endsWith('page=1')
                ? {
                    items: [{ id: firstId }],
                    pageSize: 1,
                    total: 2,
                  }
                : { items: [{ id: secondId }], pageSize: 1, total: 2 },
            ),
            { status: 200 },
          ),
        ),
      ),
    );

    await expect(fetchAdvisoryPaths('https://api.example')).resolves.toEqual([
      `/advisories/${firstId}`,
      `/advisories/${secondId}`,
    ]);
  });

  it('throws when the API is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response('unavailable', { status: 503 })),
      ),
    );

    await expect(fetchAdvisoryPaths('https://api.example')).rejects.toThrow(
      'returned 503',
    );
  });
});
