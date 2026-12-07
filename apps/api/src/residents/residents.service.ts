import { Injectable, NotFoundException } from '@nestjs/common';
import {
  type ResidentUpdate,
  residentEditSchema,
  residentListItemSchema,
  residentProfileSchema,
  residentReportSchema,
} from '@repo/shared';
import type { Executor } from '../database/transaction.js';
import {
  type NewResident,
  type ResidentDetails,
  ResidentsRepository,
} from './residents.repository.js';

export type { ResidentDetails } from './residents.repository.js';

@Injectable()
export class ResidentsService {
  constructor(private readonly repository: ResidentsRepository) {}

  async list() {
    const rows = await this.repository.findAll();
    return rows.map((row) => residentListItemSchema.encode(row));
  }

  async get(id: string) {
    const row = await this.repository.findProfile(id);
    if (!row) throw new NotFoundException('Resident not found');
    return residentProfileSchema.encode(row);
  }

  async update(id: string, values: ResidentUpdate, responderId: string) {
    if (!(await this.repository.update(id, values, responderId))) {
      throw new NotFoundException('Resident not found');
    }
    return this.get(id);
  }

  /**
   * What a resident told MIGO about themselves, so intake doesn't ask it
   * again. Null for an unknown resident.
   */
  details(id: string): Promise<ResidentDetails | null> {
    return this.repository.findDetails(id);
  }

  /**
   * Saves details a resident gives in chat. Fields left out keep their saved
   * value, so the profile holds the latest of each. Changes are recorded in
   * `ResidentEdit` with no responder.
   */
  async saveDetails(id: string, details: Partial<ResidentDetails>) {
    if (!(await this.repository.saveDetails(id, details))) {
      throw new NotFoundException('Resident not found');
    }
  }

  /**
   * Saves `name`, such as the sender's Facebook name, unless the resident
   * already has one, so a name they or a responder gave is never replaced.
   * Recorded like any change the resident makes. True when it saved.
   */
  async fillName(id: string, name: string): Promise<boolean> {
    const details = await this.repository.findDetails(id);
    if (!details || details.name !== null) return false;
    await this.repository.saveDetails(id, { name: name.slice(0, 100) });
    return true;
  }

  /**
   * A new resident with `details`, such as the sender of a `/report` form.
   * Joins the caller's transaction when given `tx`. Returns their ID.
   */
  createResident(details: NewResident, tx?: Executor) {
    return this.repository.insert(details, tx);
  }

  async edits(id: string) {
    await this.get(id); // 404 for an unknown resident
    const rows = await this.repository.findEdits(id);
    return rows.map((row) => residentEditSchema.encode(row));
  }

  async listReports(id: string) {
    await this.get(id); // 404 for an unknown resident
    const rows = await this.repository.findReports(id);
    return rows.map((row) => residentReportSchema.encode(row));
  }
}
