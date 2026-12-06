/**
 * The site's public pages, shared by the app's route head tags and the
 * robots/sitemap files the build emits. Keep it free of Vite-specific code so
 * `vite.config.ts` can import it too.
 *
 * Private pages (`/status/:token`, `/login`, `/dashboard`) stay out: they are
 * never indexed and never appear in the sitemap.
 */
export interface PublicPage {
  path: string;
  title: string;
  description: string;
}

export const PUBLIC_PAGES: PublicPage[] = [
  {
    path: '/',
    title: 'MIGO · MDRRMO Miagao',
    description:
      "Report an incident to MDRRMO Miagao through MIGO, MDRRMO Miagao's incident reporting service.",
  },
  {
    path: '/report',
    title: 'Report an incident · MIGO',
    description:
      'Report an incident to MDRRMO Miagao. Tell us what happened, where, and who needs help.',
  },
  {
    path: '/advisories',
    title: 'Advisories · MDRRMO Miagao',
    description:
      'Current and past advisories from MDRRMO Miagao, newest first. Filter by barangay.',
  },
  {
    path: '/info',
    title: 'Office information · MDRRMO Miagao',
    description:
      "MDRRMO Miagao's office address, hours, phone number and staff roles.",
  },
  {
    path: '/info/hotlines',
    title: 'Emergency hotlines · MDRRMO Miagao',
    description:
      'Emergency hotlines for Miagao: 911, police, fire, health and other partner agencies.',
  },
  {
    path: '/faq',
    title: 'FAQ · MIGO',
    description:
      "Frequently answered questions regarding MIGO, MDRRMO Miagao's incident reporting service.",
  },
  {
    path: '/privacy',
    title: 'Privacy policy · MIGO',
    description:
      'How MIGO handles the personal information residents share when reporting an incident.',
  },
  {
    path: '/terms',
    title: 'Terms of use · MIGO',
    description:
      "The terms for using MIGO, MDRRMO Miagao's incident reporting service.",
  },
];

/** Paths that must never be indexed. `robots.txt` and `_headers` use these. */
export const PRIVATE_PATHS = ['/dashboard', '/login', '/status/'];
