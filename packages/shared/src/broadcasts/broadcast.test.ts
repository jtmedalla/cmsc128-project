import { describe, expect, it } from 'vitest';
import {
  advisoryCreateSchema,
  publicAdvisoryPageQuerySchema,
} from './broadcast.js';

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
      isPublished: true,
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

describe('publicAdvisoryPageQuerySchema', () => {
  it('defaults to the first page of every barangay', () => {
    expect(publicAdvisoryPageQuerySchema.parse({})).toEqual({ page: 1 });
  });

  it('rejects a page below one', () => {
    expect(publicAdvisoryPageQuerySchema.safeParse({ page: '0' }).success).toBe(
      false,
    );
  });
});
