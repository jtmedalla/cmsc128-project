import { describe, expect, it, vi } from 'vitest';
import {
  buildAdvisoryHtml,
  buildRobots,
  buildSitemap,
  fetchPublishedAdvisories,
} from './seo-files';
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

describe('fetchPublishedAdvisories', () => {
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
                    items: [
                      {
                        id: firstId,
                        title: 'Gale warning',
                        messageBody: 'Stay clear of the shore.',
                      },
                    ],
                    pageSize: 1,
                    total: 2,
                  }
                : {
                    items: [
                      {
                        id: secondId,
                        title: null,
                        messageBody: 'Roads are passable.',
                      },
                    ],
                    pageSize: 1,
                    total: 2,
                  },
            ),
            { status: 200 },
          ),
        ),
      ),
    );

    await expect(
      fetchPublishedAdvisories('https://api.example'),
    ).resolves.toEqual([
      {
        id: firstId,
        title: 'Gale warning',
        messageBody: 'Stay clear of the shore.',
      },
      {
        id: secondId,
        title: null,
        messageBody: 'Roads are passable.',
      },
    ]);
  });

  it('retries once while the API is waking', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], pageSize: 10, total: 0 }), {
          status: 200,
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchPublishedAdvisories('https://api.example'),
    ).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws when the API is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response('unavailable', { status: 503 })),
      ),
    );

    await expect(
      fetchPublishedAdvisories('https://api.example'),
    ).rejects.toThrow('returned 503');
  });
});

describe('buildAdvisoryHtml', () => {
  const indexHtml = `<!doctype html>
<html>
  <head>
    <title data-seo-default>MIGO · MDRRMO Miagao</title>
    <meta data-seo-default name="description" content="Default description" />
    <meta property="og:type" content="website" />
    <meta data-seo-default property="og:title" content="MIGO" />
    <meta
      data-seo-default
      property="og:description"
      content="Default description"
    />
    <meta data-seo-default name="twitter:title" content="MIGO" />
  </head>
  <body></body>
</html>`;

  it('describes one advisory and leaves unrelated tags alone', () => {
    const html = buildAdvisoryHtml(
      indexHtml,
      {
        id: '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b',
        title: 'Gale warning',
        messageBody: 'Stay clear of the shore.',
      },
      'https://migo.example',
    );

    expect(html).toContain(
      '<title data-seo-default>Gale warning · MIGO</title>',
    );
    expect(html).toContain('content="Stay clear of the shore."');
    expect(html).toContain('property="og:title" content="Gale warning · MIGO"');
    expect(html).toContain(
      '<link data-seo-default rel="canonical" href="https://migo.example/advisories/0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b" />',
    );
    expect(html).toContain(
      '<meta data-seo-default property="og:url" content="https://migo.example/advisories/0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b" />',
    );
    expect(html).toContain('<meta property="og:type" content="website" />');
  });

  it('escapes tags in the advisory text', () => {
    const html = buildAdvisoryHtml(
      indexHtml,
      {
        id: '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b',
        title: 'Flood <script>',
        messageBody: 'Use "safe" routes & bridges.',
      },
      'https://migo.example',
    );

    expect(html).toContain('Flood &lt;script&gt; · MIGO');
    expect(html).toContain('Use &quot;safe&quot; routes &amp; bridges.');
    expect(html).not.toContain('<script>');
  });
});
