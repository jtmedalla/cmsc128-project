import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResidentsRepository } from './residents.repository.js';
import { ResidentsService } from './residents.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

describe('ResidentsService.fillName', () => {
  const repository = { findDetails: vi.fn(), saveDetails: vi.fn() };
  const service = new ResidentsService(
    repository as unknown as ResidentsRepository,
  );
  const details = {
    name: null,
    contactNumber: null,
    age: null,
    sex: null,
    locationText: null,
    barangayId: null,
  };

  afterEach(() => vi.resetAllMocks());

  it('saves a name for a resident without one', async () => {
    repository.findDetails.mockResolvedValue(details);
    await service.fillName('r1', 'Juan Dela Cruz');
    expect(repository.saveDetails).toHaveBeenCalledWith('r1', {
      name: 'Juan Dela Cruz',
    });
  });

  it('never replaces a name the resident or a responder gave', async () => {
    repository.findDetails.mockResolvedValue({ ...details, name: 'Juan' });
    await service.fillName('r1', 'JD Cruz');
    expect(repository.saveDetails).not.toHaveBeenCalled();
  });
});
