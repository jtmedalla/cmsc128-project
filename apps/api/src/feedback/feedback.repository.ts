import { Inject, Injectable } from '@nestjs/common';
import {
  reportStatusSchema,
  type ReportStatus,
  type ReportStatusView,
} from '@repo/shared';
import { and, desc, eq, max } from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import { report, residentChannel } from '../database/schema/index.js';

/** What a chat message about a report needs. */
export interface ReportLink {
  status: ReportStatus;
  trackingToken: string;
  incidentType: string | null;
}

/** Who to tell about a report's status, and whether Messenger still allows it. */
export interface NotifyTarget extends ReportLink {
  residentId: string | null;
  /** The resident's last Messenger message; null if they have no Messenger identity. */
  lastInboundAt: Date | null;
}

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

  /** The report's status and tracking token, or null if there is none. */
  async findReportLink(id: string): Promise<ReportLink | null> {
    const row = await this.db.query.report.findFirst({
      where: eq(report.id, id),
      columns: { status: true, trackingToken: true },
      with: { incidentType: { columns: { name: true } } },
    });
    return row ? toLink(row) : null;
  }

  /** The resident's newest report, in any status, or null if they have none. */
  async findLatestReport(residentId: string): Promise<ReportLink | null> {
    const row = await this.db.query.report.findFirst({
      where: eq(report.residentId, residentId),
      orderBy: desc(report.createdAt),
      columns: { status: true, trackingToken: true },
      with: { incidentType: { columns: { name: true } } },
    });
    return row ? toLink(row) : null;
  }

  /** The report's resident and their last Messenger message, or null if no report. */
  async findNotifyTarget(id: string): Promise<NotifyTarget | null> {
    const row = await this.db.query.report.findFirst({
      where: eq(report.id, id),
      columns: { status: true, trackingToken: true, residentId: true },
      with: { incidentType: { columns: { name: true } } },
    });
    if (!row) return null;
    let lastInboundAt: Date | null = null;
    if (row.residentId) {
      const [channel] = await this.db
        .select({ lastInboundAt: max(residentChannel.lastInboundAt) })
        .from(residentChannel)
        .where(
          and(
            eq(residentChannel.residentId, row.residentId),
            eq(residentChannel.channel, 'messenger'),
          ),
        );
      lastInboundAt = channel?.lastInboundAt ?? null;
    }
    return { ...toLink(row), residentId: row.residentId, lastInboundAt };
  }
}

function toLink(row: {
  status: ReportStatus;
  trackingToken: string;
  incidentType: { name: string } | null;
}): ReportLink {
  return {
    status: row.status,
    trackingToken: row.trackingToken,
    incidentType: row.incidentType?.name ?? null,
  };
}
