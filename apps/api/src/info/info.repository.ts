import { Inject, Injectable } from '@nestjs/common';
import type { FaqEntry, Hotline } from '@repo/shared';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import { agency, knowledgeEntry } from '../database/schema/index.js';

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

  /** Active entries `/faq` lists and chat answers from, by title for stable ties. */
  async findActiveKnowledgeEntries(): Promise<FaqEntry[]> {
    return this.db
      .select({
        id: knowledgeEntry.id,
        title: knowledgeEntry.title,
        body: knowledgeEntry.body,
        language: knowledgeEntry.language,
      })
      .from(knowledgeEntry)
      .where(eq(knowledgeEntry.isActive, true))
      .orderBy(asc(knowledgeEntry.title));
  }
}
