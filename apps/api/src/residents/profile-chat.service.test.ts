import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BarangayService } from '../geo/barangay.service.js';
import {
  formatProfile,
  isActiveProfile,
  PROFILE_DONE_CHOICE,
  PROFILE_FIELDS,
  PROFILE_INTRO,
  PROFILE_LABELS,
  PROFILE_SAVED_REPLY,
  PROFILE_SKIP_CHOICE,
  ProfileChatService,
  type ProfileField,
  type ProfileState,
} from './profile-chat.service.js';
import type { ResidentDetails, ResidentsService } from './residents.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const empty: ResidentDetails = {
  name: null,
  contactNumber: null,
  age: null,
  sex: null,
  locationText: null,
  barangayId: null,
};

describe('ProfileChatService', () => {
  let saved: ResidentDetails;
  const residents = {
    details: vi.fn(() => Promise.resolve(saved)),
    saveDetails: vi.fn((_id: string, values: Partial<ResidentDetails>) => {
      saved = { ...saved, ...values };
      return Promise.resolve();
    }),
  };
  const barangays = { findByName: vi.fn(), findIn: vi.fn() };
  const service = new ProfileChatService(
    residents as unknown as ResidentsService,
    barangays as unknown as BarangayService,
  );
  const askedAt = new Date().toISOString();
  const asking = (field: ProfileField, setup = true): ProfileState => ({
    step: 'field',
    field,
    setup,
    askedAt,
  });
  const card: ProfileState = { step: 'card', askedAt };

  beforeEach(() => {
    saved = { ...empty };
  });
  afterEach(() => vi.clearAllMocks());

  it('asks for the contact number first on a new profile', async () => {
    const reply = await service.start('r1');
    expect(reply.text).toBe(
      `${PROFILE_INTRO} What number can responders call you on?`,
    );
    expect(reply.choices).toEqual([PROFILE_SKIP_CHOICE]);
    expect(reply.state).toMatchObject({
      step: 'field',
      field: 'contactNumber',
      setup: true,
    });
  });

  it('shows the card when the resident gave details before', async () => {
    saved = { ...empty, contactNumber: '09171234567' };
    const reply = await service.start('r1');
    expect(reply.text).toContain(formatProfile(saved));
    expect(reply.choices).toEqual([
      ...PROFILE_FIELDS.map((f) => PROFILE_LABELS[f]),
      PROFILE_DONE_CHOICE,
    ]);
    expect(reply.state).toMatchObject({ step: 'card' });
  });

  it('saves an answer and asks the next unset detail', async () => {
    saved = { ...empty, age: 40 };
    const reply = await service.answer('r1', asking('name'), 'Juan Dela Cruz');
    expect(residents.saveDetails).toHaveBeenCalledWith('r1', {
      name: 'Juan Dela Cruz',
    });
    // Age is already saved, so sex comes next.
    expect(reply?.state).toMatchObject({ field: 'sex' });
    expect(reply?.choices).toEqual(['Male', 'Female', PROFILE_SKIP_CHOICE]);
  });

  it('moves on without saving when skipped', async () => {
    const reply = await service.answer('r1', asking('contactNumber'), 'skip');
    expect(residents.saveDetails).not.toHaveBeenCalled();
    expect(reply?.state).toMatchObject({ field: 'name' });
  });

  it('shows the card after the last detail', async () => {
    barangays.findByName.mockResolvedValue(null);
    barangays.findIn.mockResolvedValue({ id: 'brgy-tacas' });
    const reply = await service.answer(
      'r1',
      asking('address'),
      'Purok 3, Tacas',
    );
    expect(residents.saveDetails).toHaveBeenCalledWith('r1', {
      locationText: 'Purok 3, Tacas',
      barangayId: 'brgy-tacas',
    });
    expect(reply?.state).toMatchObject({ step: 'card' });
  });

  it('clears the barangay when a new address names none', async () => {
    saved = { ...empty, barangayId: 'brgy-tacas' };
    barangays.findByName.mockResolvedValue(null);
    barangays.findIn.mockResolvedValue(null);
    await service.answer('r1', asking('address', false), 'near the plaza');
    expect(saved.barangayId).toBeNull();
  });

  it.each([
    ['contactNumber', '12345'],
    ['name', '12345'],
    ['age', 'old'],
    ['age', '150'],
    ['sex', 'maybe'],
  ] as const)('asks %s again for "%s"', async (field, text) => {
    const reply = await service.answer('r1', asking(field), text);
    expect(residents.saveDetails).not.toHaveBeenCalled();
    expect(reply?.state).toMatchObject({ field });
  });

  it.each([
    ['age', '34 years old', { age: 34 }],
    ['sex', 'babae', { sex: 'female' }],
    ['contactNumber', '+63 917 123 4567', { contactNumber: '09171234567' }],
  ] as const)('reads %s from "%s"', async (field, text, values) => {
    await service.answer('r1', asking(field), text);
    expect(residents.saveDetails).toHaveBeenCalledWith('r1', values);
  });

  it('asks a detail tapped on the card, then shows the card again', async () => {
    saved = { ...empty, name: 'Juan', age: 40 };
    const picked = await service.answer('r1', card, 'age');
    expect(picked?.state).toMatchObject({ field: 'age', setup: false });

    const reply = await service.answer('r1', picked!.state!, '41');
    expect(saved.age).toBe(41);
    expect(reply?.state).toMatchObject({ step: 'card' });
  });

  it('finishes on Done', async () => {
    await expect(service.answer('r1', card, 'done')).resolves.toEqual({
      text: PROFILE_SAVED_REPLY,
      state: null,
    });
  });

  it('leaves other text at the card to chat', async () => {
    await expect(
      service.answer('r1', card, 'may sunog sa Tacas'),
    ).resolves.toBeNull();
  });
});

describe('isActiveProfile', () => {
  const now = new Date('2026-12-07T10:00:00.000Z');

  it.each([
    ['2026-12-07T09:45:00.000Z', true],
    ['2026-12-07T09:00:00.000Z', false],
  ])('a state asked at %s is active: %s', (askedAt, active) => {
    expect(isActiveProfile({ step: 'card', askedAt }, now)).toBe(active);
  });
});
