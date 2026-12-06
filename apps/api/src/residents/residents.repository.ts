import { Inject, Injectable } from '@nestjs/common';
import { residentEditValueSchema, type ResidentUpdate } from '@repo/shared';
import { asc, countDistinct, desc, eq, max } from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import type { Executor } from '../database/transaction.js';
import {
  barangay,
  report,
  resident,
  residentChannel,
  residentEdit,
  user,
} from '../database/schema/index.js';
import { changedFields } from './resident-edits.js';

/** Columns the directory and the profile share, so they don't drift. */
const listColumns = {
  id: resident.id,
  name: resident.name,
  contactNumber: resident.contactNumber,
  barangay: barangay.name,
  reportCount: countDistinct(report.id),
  broadcastsOptIn: resident.broadcastsOptIn,
  languagePreference: resident.languagePreference,
  lastMessaged: max(residentChannel.lastInboundAt),
};

/** What residents give when they report, saved and reused on their next report. */
const contactColumns = {
  name: resident.name,
  contactNumber: resident.contactNumber,
  barangayId: resident.barangayId,
};

export type ContactDetails = Pick<
  typeof resident.$inferSelect,
  keyof typeof contactColumns
>;

/** jsonb is unchecked; a value of the wrong shape becomes null instead of a 500. */
function checkValue(value: unknown) {
  return residentEditValueSchema.safeParse(value).data ?? null;
}

@Injectable()
export class ResidentsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Every resident with their directory columns, by name. */
  findAll() {
    return this.db
      .select(listColumns)
      .from(resident)
      .leftJoin(barangay, eq(resident.barangayId, barangay.id))
      .leftJoin(report, eq(report.residentId, resident.id))
      .leftJoin(residentChannel, eq(residentChannel.residentId, resident.id))
      .groupBy(resident.id, barangay.name)
      .orderBy(asc(resident.name));
  }

  /** One resident's profile columns, or null. */
  async findProfile(id: string) {
    const [row] = await this.db
      .select({
        ...listColumns,
        age: resident.age,
        sex: resident.sex,
        locationText: resident.locationText,
      })
      .from(resident)
      .leftJoin(barangay, eq(resident.barangayId, barangay.id))
      .leftJoin(report, eq(report.residentId, resident.id))
      .leftJoin(residentChannel, eq(residentChannel.residentId, resident.id))
      .where(eq(resident.id, id))
      .groupBy(resident.id, barangay.name);
    return row ?? null;
  }
  /**
   * Saves the values and records each changed field, in one transaction. The row
   * lock makes two simultaneous edits record their old values correctly.
   * Null when no resident has the ID.
   */
  async update(id: string, values: ResidentUpdate, responderId: string) {
    return this.db.transaction(async (tx) => {
      const [current] = await tx
        .select({
          name: resident.name,
          contactNumber: resident.contactNumber,
          age: resident.age,
          sex: resident.sex,
          locationText: resident.locationText,
          languagePreference: resident.languagePreference,
          broadcastsOptIn: resident.broadcastsOptIn,
        })
        .from(resident)
        .where(eq(resident.id, id))
        .for('update');
      if (!current) return null;

      const changed = changedFields(current, values);
      if (changed.length) {
        await tx.update(resident).set(values).where(eq(resident.id, id));
        await tx.insert(residentEdit).values(
          changed.map((field) => ({
            residentId: id,
            responderId,
            field,
            oldValue: current[field],
            newValue: values[field],
          })),
        );
      }
      return { id };
    });
  }

  /** A resident's name, contact number and barangay, or null. */
  async findContactDetails(id: string) {
    const [row] = await this.db
      .select(contactColumns)
      .from(resident)
      .where(eq(resident.id, id));
    return row ?? null;
  }

  /** A new resident with `details`; returns their ID. */
  async insert(details: Partial<ContactDetails>, tx: Executor = this.db) {
    const [created] = await tx
      .insert(resident)
      .values(details)
      .returning({ id: resident.id });
    return created!.id;
  }

  /** Saves the given details; fields left out keep their value. */
  async updateContactDetails(id: string, details: Partial<ContactDetails>) {
    await this.db.update(resident).set(details).where(eq(resident.id, id));
  }

  /** A resident's edits, newest first, with the responder's name. */
  async findEdits(id: string) {
    const rows = await this.db
      .select({
        id: residentEdit.id,
        responder: { id: user.id, name: user.name },
        field: residentEdit.field,
        oldValue: residentEdit.oldValue,
        newValue: residentEdit.newValue,
        editedAt: residentEdit.editedAt,
      })
      .from(residentEdit)
      .innerJoin(user, eq(user.id, residentEdit.responderId))
      .where(eq(residentEdit.residentId, id))
      .orderBy(desc(residentEdit.editedAt));
    return rows.map((row) => ({
      ...row,
      oldValue: checkValue(row.oldValue),
      newValue: checkValue(row.newValue),
    }));
  }
  findReports(residentId: string) {
    return this.db
      .select({
        id: report.id,
        status: report.status,
        severity: report.severity,
        createdAt: report.createdAt,
      })
      .from(report)
      .where(eq(report.residentId, residentId))
      .orderBy(desc(report.createdAt));
  }
}
