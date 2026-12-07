import { Inject, Injectable } from '@nestjs/common';
import type {
  BarangayLandType,
  BroadcastDetail,
  BroadcastPage,
  BroadcastPageQuery,
  BroadcastSummary,
  DeliveryStatus,
  HazardType,
  PublicAdvisory,
  PublicAdvisoryPage,
  PublicAdvisoryPageQuery,
  SourceChannel,
} from '@repo/shared';
import {
  and,
  arrayContains,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  or,
  sql,
} from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import {
  barangay,
  broadcast,
  broadcastDelivery,
  resident,
  residentChannel,
} from '../database/schema/index.js';

function emptyDeliveries(): Record<DeliveryStatus, number> {
  return { queued: 0, sent: 0, failed: 0, outside_window: 0 };
}

export interface BroadcastRecipient {
  deliveryId: string;
  residentId: string;
  channel: SourceChannel;
  lastInboundAt: Date | null;
}

export interface QueuedBroadcastDelivery extends BroadcastRecipient {
  messageBody: string;
  sentAt: Date;
}

interface CreateAdvisoryData {
  createdBy: string;
  title: string | null;
  messageBody: string;
  targetBarangayIds: string[];
  targetHazards: HazardType[];
  targetLandTypes: BarangayLandType[];
  isPublished: boolean;
  sentAt: Date;
}

const BROADCAST_PAGE_SIZE = 5;
const PUBLIC_ADVISORY_PAGE_SIZE = 10;

@Injectable()
export class BroadcastsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Saves an advisory and one Messenger delivery record per targeted opt-in. */
  async createAdvisory(input: CreateAdvisoryData): Promise<{
    id: string;
    recipients: BroadcastRecipient[];
  }> {
    return this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(broadcast)
        .values({
          createdBy: input.createdBy,
          kind: 'advisory',
          title: input.title,
          messageBody: input.messageBody,
          targetBarangayIds: input.targetBarangayIds,
          targetHazards: input.targetHazards,
          targetLandTypes: input.targetLandTypes,
          isPublished: input.isPublished,
          sentAt: input.sentAt,
        })
        .returning({ id: broadcast.id });
      if (!created) throw new Error('Failed to create broadcast');

      const rows = await tx
        .select({
          residentId: resident.id,
          lastInboundAt: residentChannel.lastInboundAt,
        })
        .from(resident)
        .leftJoin(
          residentChannel,
          and(
            eq(residentChannel.residentId, resident.id),
            eq(residentChannel.channel, 'messenger'),
          ),
        )
        .where(
          and(
            eq(resident.broadcastsOptIn, true),
            input.targetBarangayIds.length
              ? inArray(resident.barangayId, input.targetBarangayIds)
              : undefined,
          ),
        )
        .orderBy(desc(residentChannel.lastInboundAt));

      const recipientsByResident = new Map<
        string,
        Omit<BroadcastRecipient, 'deliveryId'>
      >();
      for (const row of rows) {
        const current = recipientsByResident.get(row.residentId);
        if (
          !current ||
          (row.lastInboundAt !== null &&
            (current.lastInboundAt === null ||
              row.lastInboundAt > current.lastInboundAt))
        ) {
          recipientsByResident.set(row.residentId, {
            residentId: row.residentId,
            channel: 'messenger',
            lastInboundAt: row.lastInboundAt,
          });
        }
      }

      const targetRecipients = [...recipientsByResident.values()];
      const deliveries = targetRecipients.length
        ? await tx
            .insert(broadcastDelivery)
            .values(
              targetRecipients.map((recipient) => ({
                broadcastId: created.id,
                residentId: recipient.residentId,
                channel: recipient.channel,
                status: 'queued' as const,
              })),
            )
            .returning({
              id: broadcastDelivery.id,
              residentId: broadcastDelivery.residentId,
            })
        : [];
      const deliveryIds = new Map(
        deliveries.map((delivery) => [delivery.residentId, delivery.id]),
      );

      return {
        id: created.id,
        recipients: targetRecipients.map((recipient) => {
          const deliveryId = deliveryIds.get(recipient.residentId);
          if (!deliveryId) {
            throw new Error('Failed to create broadcast delivery');
          }
          return { ...recipient, deliveryId };
        }),
      };
    });
  }

  /** Persists the outcome of one delivery attempt. */
  async updateDeliveryStatus(
    deliveryId: string,
    status: DeliveryStatus,
    sentAt: Date | null,
  ): Promise<void> {
    await this.db
      .update(broadcastDelivery)
      .set({ status, sentAt })
      .where(eq(broadcastDelivery.id, deliveryId));
  }

  /** Finds persisted queued advisory deliveries after a cursor for recovery. */
  async findQueuedDeliveries(
    afterDeliveryId: string | null,
    limit: number,
  ): Promise<QueuedBroadcastDelivery[]> {
    const rows = await this.db
      .select({
        deliveryId: broadcastDelivery.id,
        residentId: broadcastDelivery.residentId,
        channel: broadcastDelivery.channel,
        lastInboundAt: residentChannel.lastInboundAt,
        messageBody: broadcast.messageBody,
        sentAt: broadcast.sentAt,
      })
      .from(broadcastDelivery)
      .innerJoin(broadcast, eq(broadcast.id, broadcastDelivery.broadcastId))
      .leftJoin(
        residentChannel,
        and(
          eq(residentChannel.residentId, broadcastDelivery.residentId),
          eq(residentChannel.channel, broadcastDelivery.channel),
        ),
      )
      .where(
        and(
          eq(broadcastDelivery.status, 'queued'),
          eq(broadcast.kind, 'advisory'),
          isNotNull(broadcast.sentAt),
          afterDeliveryId
            ? gt(broadcastDelivery.id, afterDeliveryId)
            : undefined,
        ),
      )
      .orderBy(asc(broadcastDelivery.id))
      .limit(limit);

    return rows.flatMap((row) =>
      row.sentAt === null ? [] : [{ ...row, sentAt: row.sentAt }],
    );
  }

  /** One sent advisory with its creator and persisted delivery counts. */
  async findAdvisorySummary(id: string): Promise<BroadcastSummary | null> {
    const row = await this.db.query.broadcast.findFirst({
      where: and(
        eq(broadcast.id, id),
        eq(broadcast.kind, 'advisory'),
        isNotNull(broadcast.sentAt),
      ),
      columns: {
        id: true,
        kind: true,
        title: true,
        messageBody: true,
        isPublished: true,
        sentAt: true,
      },
      with: {
        creator: { columns: { id: true, name: true } },
      },
    });
    if (!row?.sentAt) return null;

    const deliveries = await this.countDeliveries([id]);
    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      messageBody: row.messageBody,
      isPublished: row.isPublished,
      sentAt: row.sentAt,
      createdBy: row.creator,
      deliveries: deliveries.get(id) ?? emptyDeliveries(),
    };
  }

  /** One sent broadcast with its resolved target and resident-level deliveries. */
  async findBroadcastDetails(id: string): Promise<BroadcastDetail | null> {
    const row = await this.db.query.broadcast.findFirst({
      where: and(eq(broadcast.id, id), isNotNull(broadcast.sentAt)),
      columns: {
        id: true,
        kind: true,
        title: true,
        messageBody: true,
        isPublished: true,
        sentAt: true,
        targetBarangayIds: true,
        targetHazard: true,
        targetHazards: true,
        targetLandTypes: true,
      },
      with: {
        creator: { columns: { id: true, name: true } },
        deliveries: {
          columns: {
            id: true,
            channel: true,
            status: true,
            sentAt: true,
          },
          with: {
            resident: {
              columns: { id: true, name: true },
              with: {
                barangay: {
                  columns: { id: true, name: true },
                },
              },
            },
          },
        },
      },
    });
    if (!row?.sentAt) return null;

    const targetBarangayRows = row.targetBarangayIds.length
      ? await this.db
          .select({ id: barangay.id, name: barangay.name })
          .from(barangay)
          .where(inArray(barangay.id, row.targetBarangayIds))
          .orderBy(asc(barangay.name))
      : [];
    const targetBarangayNames = new Map(
      targetBarangayRows.map(({ id, name }) => [id, name]),
    );
    const deliveryCounts = emptyDeliveries();
    const deliveries = row.deliveries.map((delivery) => {
      deliveryCounts[delivery.status] += 1;
      return {
        id: delivery.id,
        resident: delivery.resident,
        barangay: delivery.resident.barangay,
        channel: delivery.channel,
        status: delivery.status,
        sentAt: delivery.sentAt,
      };
    });

    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      messageBody: row.messageBody,
      isPublished: row.isPublished,
      sentAt: row.sentAt,
      createdBy: row.creator,
      target: {
        barangays: row.targetBarangayIds.map((id) => ({
          id,
          name: targetBarangayNames.get(id) ?? null,
        })),
        hazards: [
          ...new Set([
            ...(row.targetHazard ? [row.targetHazard] : []),
            ...row.targetHazards,
          ]),
        ],
        landTypes: row.targetLandTypes,
      },
      deliveries,
      deliveryCounts,
    };
  }

  /** A page of sent broadcasts, newest first, with their targets and delivery counts. */
  async findBroadcastPage({
    page,
    search,
  }: BroadcastPageQuery): Promise<BroadcastPage> {
    const where = and(
      isNotNull(broadcast.sentAt),
      search
        ? or(
            ilike(broadcast.title, `%${search}%`),
            ilike(broadcast.messageBody, `%${search}%`),
          )
        : undefined,
    );
    const [rows, [totalRow]] = await Promise.all([
      this.db.query.broadcast.findMany({
        where,
        orderBy: [desc(broadcast.sentAt), desc(broadcast.id)],
        offset: (page - 1) * BROADCAST_PAGE_SIZE,
        limit: BROADCAST_PAGE_SIZE,
        columns: {
          id: true,
          kind: true,
          title: true,
          messageBody: true,
          isPublished: true,
          sentAt: true,
          targetBarangayIds: true,
          targetHazard: true,
          targetHazards: true,
          targetLandTypes: true,
        },
        with: {
          creator: { columns: { id: true, name: true } },
        },
      }),
      this.db.select({ count: count() }).from(broadcast).where(where),
    ]);

    const ids = rows.map((row) => row.id);
    const deliveries = await this.countDeliveries(ids);
    const targetBarangayIds = [
      ...new Set(rows.flatMap((row) => row.targetBarangayIds)),
    ];
    const barangayRows = targetBarangayIds.length
      ? await this.db
          .select({ id: barangay.id, name: barangay.name })
          .from(barangay)
          .where(inArray(barangay.id, targetBarangayIds))
      : [];
    const barangayNames = new Map(
      barangayRows.map(({ id, name }) => [id, name]),
    );
    const items = rows.flatMap((row) =>
      row.sentAt === null
        ? []
        : [
            {
              id: row.id,
              kind: row.kind,
              title: row.title,
              messageBody: row.messageBody,
              isPublished: row.isPublished,
              sentAt: row.sentAt,
              createdBy: row.creator,
              deliveries: deliveries.get(row.id) ?? emptyDeliveries(),
              target: {
                barangays: row.targetBarangayIds.map((id) => ({
                  id,
                  name: barangayNames.get(id) ?? null,
                })),
                hazards: [
                  ...new Set([
                    ...(row.targetHazard ? [row.targetHazard] : []),
                    ...row.targetHazards,
                  ]),
                ],
                landTypes: row.targetLandTypes,
              },
            },
          ],
    );

    return {
      items,
      page,
      total: totalRow?.count ?? 0,
    };
  }

  /** The five most recently sent advisories, newest first, with their creator and delivery counts. */
  async findRecentAdvisories(): Promise<BroadcastSummary[]> {
    const rows = await this.db.query.broadcast.findMany({
      where: and(eq(broadcast.kind, 'advisory'), isNotNull(broadcast.sentAt)),
      orderBy: (row, { desc }) => desc(row.sentAt),
      limit: 5,
      columns: {
        id: true,
        kind: true,
        title: true,
        messageBody: true,
        isPublished: true,
        sentAt: true,
      },
      with: {
        creator: {
          columns: { id: true, name: true },
        },
      },
    });

    const deliveries = await this.countDeliveries(rows.map((row) => row.id));

    return rows
      .filter((row) => row.sentAt !== null)
      .map((row) => ({
        id: row.id,
        kind: row.kind,
        title: row.title,
        messageBody: row.messageBody,
        isPublished: row.isPublished,
        sentAt: row.sentAt!,
        createdBy: row.creator,
        deliveries: deliveries.get(row.id) ?? emptyDeliveries(),
      }));
  }

  /**
   * A page of published, sent advisories for the public site. Nothing about
   * residents or deliveries leaves this query.
   */
  async findPublishedAdvisoryPage({
    page,
    barangay: barangayId,
  }: PublicAdvisoryPageQuery): Promise<PublicAdvisoryPage> {
    const where = and(
      eq(broadcast.kind, 'advisory'),
      eq(broadcast.isPublished, true),
      isNotNull(broadcast.sentAt),
      // An empty target means the whole municipality, so it matches every filter.
      barangayId
        ? or(
            sql`cardinality(${broadcast.targetBarangayIds}) = 0`,
            arrayContains(broadcast.targetBarangayIds, [barangayId]),
          )
        : undefined,
    );
    const [rows, [totalRow]] = await Promise.all([
      this.db.query.broadcast.findMany({
        where,
        orderBy: [desc(broadcast.sentAt), desc(broadcast.id)],
        offset: (page - 1) * PUBLIC_ADVISORY_PAGE_SIZE,
        limit: PUBLIC_ADVISORY_PAGE_SIZE,
        columns: {
          id: true,
          title: true,
          messageBody: true,
          sentAt: true,
          targetBarangayIds: true,
        },
      }),
      this.db.select({ count: count() }).from(broadcast).where(where),
    ]);

    const names = await this.findBarangayNames(
      rows.flatMap((row) => row.targetBarangayIds),
    );

    return {
      items: rows.flatMap((row) =>
        row.sentAt === null
          ? []
          : [
              {
                id: row.id,
                title: row.title,
                messageBody: row.messageBody,
                sentAt: row.sentAt,
                targetBarangays: row.targetBarangayIds.flatMap((id) => {
                  const name = names.get(id);
                  return name ? [{ id, name }] : [];
                }),
              },
            ],
      ),
      page,
      pageSize: PUBLIC_ADVISORY_PAGE_SIZE,
      total: totalRow?.count ?? 0,
    };
  }

  /** One published, sent advisory, or null when it is not public. */
  async findPublishedAdvisory(id: string): Promise<PublicAdvisory | null> {
    const row = await this.db.query.broadcast.findFirst({
      where: and(
        eq(broadcast.id, id),
        eq(broadcast.kind, 'advisory'),
        eq(broadcast.isPublished, true),
        isNotNull(broadcast.sentAt),
      ),
      columns: {
        id: true,
        title: true,
        messageBody: true,
        sentAt: true,
        targetBarangayIds: true,
      },
    });
    if (!row?.sentAt) return null;

    const names = await this.findBarangayNames(row.targetBarangayIds);
    return {
      id: row.id,
      title: row.title,
      messageBody: row.messageBody,
      sentAt: row.sentAt,
      targetBarangays: row.targetBarangayIds.flatMap((barangayId) => {
        const name = names.get(barangayId);
        return name ? [{ id: barangayId, name }] : [];
      }),
    };
  }

  /** Changes only the publish flag; false when no sent advisory has that ID. */
  async setAdvisoryPublished(
    id: string,
    isPublished: boolean,
  ): Promise<boolean> {
    const [row] = await this.db
      .update(broadcast)
      .set({ isPublished })
      .where(
        and(
          eq(broadcast.id, id),
          eq(broadcast.kind, 'advisory'),
          isNotNull(broadcast.sentAt),
        ),
      )
      .returning({ id: broadcast.id });
    return row !== undefined;
  }

  /** Names for the given barangay IDs, keyed by ID. */
  private async findBarangayNames(
    barangayIds: string[],
  ): Promise<Map<string, string>> {
    if (barangayIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: barangay.id, name: barangay.name })
      .from(barangay)
      .where(inArray(barangay.id, barangayIds));
    return new Map(rows.map(({ id, name }) => [id, name]));
  }

  /** Delivery counts per status for each of the given broadcasts. */
  private async countDeliveries(
    broadcastIds: string[],
  ): Promise<Map<string, Record<DeliveryStatus, number>>> {
    const counts = new Map<string, Record<DeliveryStatus, number>>();
    if (broadcastIds.length === 0) return counts;

    const rows = await this.db
      .select({
        broadcastId: broadcastDelivery.broadcastId,
        status: broadcastDelivery.status,
        count: count(),
      })
      .from(broadcastDelivery)
      .where(inArray(broadcastDelivery.broadcastId, broadcastIds))
      .groupBy(broadcastDelivery.broadcastId, broadcastDelivery.status);

    for (const row of rows) {
      const entry = counts.get(row.broadcastId) ?? emptyDeliveries();
      entry[row.status] = row.count;
      counts.set(row.broadcastId, entry);
    }
    return counts;
  }
}
