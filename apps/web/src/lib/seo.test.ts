import { describe, expect, it } from 'vitest';
import { canonicalUrl, noindexHead, pageHead, SITE_URL } from './seo';

describe('pageHead', () => {
  it('sets the title, description and absolute canonical of a public page', () => {
    const head = pageHead('/info');

    expect(head.meta).toContainEqual({
      title: 'Office information · MDRRMO Miagao',
    });
    expect(head.meta).toContainEqual({
      name: 'description',
      content:
        "MDRRMO Miagao's office address, hours, phone number and staff roles.",
    });
    expect(head.meta).toContainEqual({
      property: 'og:url',
      content: `${SITE_URL}/info`,
    });
    expect(head.links).toEqual([
      { rel: 'canonical', href: `${SITE_URL}/info` },
    ]);
  });

  it('fails for a page that is not public', () => {
    expect(() => pageHead('/login')).toThrow();
  });
});

describe('canonicalUrl', () => {
  it.each([
    ['/', `${SITE_URL}/`],
    ['/report', `${SITE_URL}/report`],
    ['/info/hotlines', `${SITE_URL}/info/hotlines`],
  ])('turns %s into %s', (path, expected) => {
    expect(canonicalUrl(path)).toBe(expected);
  });
});

describe('noindexHead', () => {
  it('titles the page and tells crawlers to stay away', () => {
    const head = noindexHead('Responder sign in · MIGO');

    expect(head.meta).toContainEqual({ title: 'Responder sign in · MIGO' });
    expect(head.meta).toContainEqual({
      name: 'robots',
      content: 'noindex, nofollow',
    });
  });
});
