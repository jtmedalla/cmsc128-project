/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildRobots, buildSitemap } from './src/lib/seo-files';
import { PUBLIC_PAGES } from './src/lib/site';

/**
 * Emits the crawler files at build time, so their absolute URLs follow
 * `VITE_SITE_URL` instead of a hardcoded host.
 */
function seoFiles(siteUrl: string): Plugin {
  return {
    name: 'migo-seo-files',
    apply: 'build',
    transformIndexHtml(html) {
      // Vite replaces `%VITE_SITE_URL%` on its own when the env var is set;
      // this keeps the fallback working when it isn't (tests, local builds).
      return html.replaceAll('%VITE_SITE_URL%', siteUrl);
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: buildRobots(siteUrl),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemap(PUBLIC_PAGES, siteUrl),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(
    /\/+$/,
    '',
  );

  return {
    plugins: [
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      tailwindcss(),
      seoFiles(siteUrl),
      VitePWA({
        registerType: 'autoUpdate',
        pwaAssets: { config: true },
        manifest: {
          name: 'MIGO',
          short_name: 'MIGO',
          description: 'MDRRMO Miagao incident reporting and response',
          lang: 'en',
          start_url: '/',
          display: 'standalone',
          theme_color: '#233052',
          background_color: '#ffffff',
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          /*
           * The map page's ~1 MB bundle stays out of the install-time precache,
           * so only people who open Map download it (NFR9). It's cached on first
           * use instead; hashed file names make CacheFirst safe.
           */
          globIgnores: ['**/assets/map-*'],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/map-[^/]+\.(?:js|css)$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'map-assets',
                // Old builds' files drop out instead of piling up.
                expiration: { maxEntries: 4 },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['src/testing/setup.ts'],
    },
  };
});
