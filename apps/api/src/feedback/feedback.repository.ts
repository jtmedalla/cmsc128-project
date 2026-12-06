import { Inject, Injectable } from '@nestjs/common';
import { reportStatusSchema, type ReportStatusView } from '@repo/shared';
import { eq } from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import { report } from '../database/schema/index.js';

@Injectable()
export class FeedbackRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** A report as the public status page shows it, or null for an unknown token. */
  async findStatusByToken(token: string): Promise<ReportStatusView | null> {
    const row = await this.db.query.report.findFirst({
      where: eq(report.trackingToken, token),
      // Only what the page shows: nothing personal (NFR3).
      columns: { status: true, createdAt: true, updatedAt: true },
      with: {
        incidentType: { columns: { code: true, name: true } },
        barangay: { columns: { name: true } },
        edits: {
          columns: { newValue: true, responderId: true, editedAt: true },
          where: (e, { eq }) => eq(e.field, 'status'),
          orderBy: (e, { asc }) => asc(e.editedAt),
        },
      },
    });
    if (!row) return null;
    const { createdAt, edits, ...rest } = row;
    const history = edits.flatMap(({ newValue, editedAt }) => {
      // jsonb is unchecked; skip a value that isn't a status.
      const status = reportStatusSchema.safeParse(newValue).data;
      return status ? [{ status, at: editedAt }] : [];
    });
    return {
      ...rest,
      // A resident's cancel is the only status edit without a responder.
      cancelledByResident: edits.some((e) => e.responderId === null),
      submittedAt: createdAt,
      history,
    };
  }
}
