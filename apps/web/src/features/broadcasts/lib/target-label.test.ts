import type { PublicAdvisory } from '@repo/shared';
import { describe, expect, it } from 'vitest';
import { targetLabel } from './target-label';

const advisory: PublicAdvisory = {
  id: '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b',
  title: 'Gale warning',
  messageBody: 'Stay clear of the shore.',
  sentAt: new Date('2026-10-29T08:30:00.000Z'),
  targetBarangays: [],
};

function withBarangays(...names: string[]): PublicAdvisory {
  return {
    ...advisory,
    targetBarangays: names.map((name, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name,
    })),
  };
}

describe('targetLabel', () => {
  it('names every target for the whole municipality', () => {
    expect(targetLabel(advisory)).toBe('All of Miagao');
  });

  it('lists one or two barangays', () => {
    expect(targetLabel(withBarangays('Mat-y'))).toBe('Mat-y');
    expect(targetLabel(withBarangays('Mat-y', 'Tacas'))).toBe(
      'Mat-y and Tacas',
    );
  });

  it('summarizes longer target lists', () => {
    expect(
      targetLabel(withBarangays('Mat-y', 'Tacas', 'Baybay Norte', 'Indag-an')),
    ).toBe('Mat-y, Tacas and 2 more');
  });
});
