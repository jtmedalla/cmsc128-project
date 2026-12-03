import { Inject, Injectable } from '@nestjs/common';
import type { Hotline } from '@repo/shared';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import { agency, knowledgeEntry } from '../database/schema/index.js';

/** An active knowledge-base entry, as chat answers use it. */
export interface KnowledgeAnswer {
  title: string;
  body: string;
}

@Injectable()
export class InfoRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Public, active agencies with a number, by name. */
  async findHotlines(): Promise<Hotline[]> {
    const rows = await this.db
      .select({ name: agency.name, contactNumber: agency.contactNumber })
      .from(agency)
      .where(
        and(
          eq(agency.isPublic, true),
          eq(agency.isActive, true),
          isNotNull(agency.contactNumber),
        ),
      )
      .orderBy(agency.name);
    return rows.map((row) => ({ ...row, contactNumber: row.contactNumber! }));
  }

  /** Active entries chat may answer from, by title so ties are stable. */
  async findActiveKnowledgeEntries(): Promise<KnowledgeAnswer[]> {
    return this.db
      .select({ title: knowledgeEntry.title, body: knowledgeEntry.body })
      .from(knowledgeEntry)
      .where(eq(knowledgeEntry.isActive, true))
      .orderBy(asc(knowledgeEntry.title));
  }
}
