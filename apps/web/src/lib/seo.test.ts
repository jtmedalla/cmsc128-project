import { describe, expect, it } from 'vitest';
import {
  advisoryHead,
  canonicalUrl,
  noindexHead,
  pageHead,
  SITE_URL,
} from './seo';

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

describe('advisoryHead', () => {
  it('uses the advisory title, message and canonical path', () => {
    const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
    const head = advisoryHead({
      id,
      title: 'Gale warning',
      messageBody: 'Stay clear of the shore.',
    });

    expect(head.meta).toContainEqual({ title: 'Gale warning · MIGO' });
    expect(head.meta).toContainEqual({
      name: 'description',
      content: 'Stay clear of the shore.',
    });
    expect(head.links).toEqual([
      { rel: 'canonical', href: `${SITE_URL}/advisories/${id}` },
    ]);
  });

  it('falls back for an advisory without a title and trims long text', () => {
    const head = advisoryHead({
      id: '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b',
      title: null,
      messageBody: 'word '.repeat(100),
    });

    expect(head.meta).toContainEqual({ title: 'Advisory · MDRRMO Miagao' });
    const description = head.meta.find(
      (tag) => 'name' in tag && tag.name === 'description',
    ) as { content: string };
    expect(description.content.endsWith('…')).toBe(true);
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
