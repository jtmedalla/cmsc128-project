import { describe, expect, it, vi } from 'vitest';
import { profileName } from './messenger.js';

vi.mock('../config/env.js', () => ({ env: {} }));

describe('profileName', () => {
  it.each([
    [
      { profile: { first_name: 'Juan', last_name: 'Dela Cruz' } },
      'Juan Dela Cruz',
    ],
    [{ profile: { first_name: ' Ana ' } }, 'Ana'],
    [{ profile: { id: 'psid-1' } }, null],
    [{ profile: { first_name: '', last_name: ' ' } }, null],
    [undefined, null],
  ])('reads %j as %j', (metadata, name) => {
    expect(profileName(metadata)).toBe(name);
  });
});
