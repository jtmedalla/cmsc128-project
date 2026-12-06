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
  type ContactDetails,
  ResidentsRepository,
} from './residents.repository.js';

export type { ContactDetails } from './residents.repository.js';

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
   * The name, contact number and barangay a resident gave before, so intake
   * doesn't ask for them again. Null for an unknown resident.
   */
  contactDetails(id: string): Promise<ContactDetails | null> {
    return this.repository.findContactDetails(id);
  }

  /**
   * Saves details a resident gives while reporting. Fields left out keep their
   * saved value, so the profile holds the latest of each. Unlike a
   * responder's edit, it isn't recorded in `ResidentEdit`.
   */
  saveContactDetails(id: string, details: Partial<ContactDetails>) {
    return this.repository.updateContactDetails(id, details);
  }

  /**
   * A new resident with `details`, such as the sender of a `/report` form.
   * Joins the caller's transaction when given `tx`. Returns their ID.
   */
  createResident(details: Partial<ContactDetails>, tx?: Executor) {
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
