import { describe, expect, it, vi } from 'vitest';
import { ExtractionSpecService, toClassified } from './extraction.js';
import type { BarangayService } from '../geo/barangay.service.js';
import type { IntakeService } from './intake.service.js';

// IntakeService, a dependency of the spec, reads env on import.
vi.mock('../config/env.js', () => ({ env: {} }));

const sure = (value: unknown) => ({ value, confidence: 0.9 });

describe('toClassified', () => {
  it('maps answers, reading a time without an offset as Philippine time', () => {
    const { intent, fields } = toClassified({
      intent: sure('question'),
      incidentType: sure('fire'),
      incidentAt: sure('2026-12-03T08:30:00'),
    });

    expect(intent).toEqual({ value: 'question', confidence: 0.9 });
    expect(fields.incidentType).toEqual({ value: 'fire', confidence: 0.9 });
    expect(fields.incidentAt.value).toBe('2026-12-03T00:30:00.000Z');
  });

  it("gives a missing value the model's confidence that the message doesn't say", () => {
    const { fields } = toClassified({
      // Clairic: a separate probability of absence.
      barangay: { value: null, confidence: null, p_null: 0.95 },
      // An LLM: its confidence in the null.
      severity: { value: null, confidence: 0.8 },
    });

    expect(fields.barangay).toEqual({ value: null, confidence: 0.95 });
    expect(fields.severity).toEqual({ value: null, confidence: 0.8 });
  });

  it('drops an invalid value with no confidence', () => {
    const { intent, fields } = toClassified({
      intent: sure('gossip'),
      severity: sure('extreme'),
    });

    expect(intent).toEqual({ value: 'unclear', confidence: 0 });
    expect(fields.severity).toEqual({ value: null, confidence: 0 });
  });

  it('keeps victims unknown on an empty list unless the message says no one is hurt', () => {
    const missed = toClassified({ victims: sure([]), noOneHurt: sure(false) });
    expect(missed.fields.victims.value).toBeNull();

    const none = toClassified({ victims: sure([]), noOneHurt: sure(true) });
    expect(none.fields.victims).toEqual({ value: [], confidence: 0.9 });
  });

  it('maps listed people to victims, dropping a reversed age range', () => {
    const { fields } = toClassified({
      victims: sure([
        { sex: 'female', ageMin: 60, ageMax: null, condition: 'Burns' },
        { sex: null, ageMin: 30, ageMax: 20, condition: null },
      ]),
    });

    expect(fields.victims.value).toEqual([
      { sex: 'female', ageMin: 60, ageMax: null, medicalCondition: 'Burns' },
      { sex: null, ageMin: 30, ageMax: null, medicalCondition: null },
    ]);
  });
});

describe('ExtractionSpecService', () => {
  it('gives incidentAt the Manila time to count back from, in its own instructions', async () => {
    const service = new ExtractionSpecService(
      { incidentTypes: () => Promise.resolve([]) } as unknown as IntakeService,
      { list: () => Promise.resolve([]) } as unknown as BarangayService,
    );

    const spec = await service.spec(new Date('2026-12-03T07:00:00Z'));

    expect(spec.today).toBe('2026-12-03');
    expect(spec.fields.incidentAt!.instructions).toContain(
      'It is now 2026-12-03T15:00',
    );
    expect(spec.fields.incidentAt!.instructions).toContain('never ending in Z');
  });
});
