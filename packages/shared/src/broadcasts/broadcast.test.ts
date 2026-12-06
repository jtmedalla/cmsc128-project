import { describe, expect, it } from 'vitest';
import { advisoryCreateSchema } from './broadcast.js';

describe('advisoryCreateSchema', () => {
  const content = {
    title: 'Gale warning',
    message: 'Stay clear of the shore.',
  };

  it('defaults empty targeting filters to unrestricted targeting', () => {
    expect(advisoryCreateSchema.parse(content)).toMatchObject({
      targetBarangayIds: [],
      targetHazards: [],
      targetLandTypes: [],
    });
  });

  it.each([{ targetHazards: ['flood'] }, { targetLandTypes: ['coastal'] }])(
    'rejects filters without selected barangays: %o',
    (target) => {
      expect(
        advisoryCreateSchema.safeParse({ ...content, ...target }).success,
      ).toBe(false);
    },
  );
});
