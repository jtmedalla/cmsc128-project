import { Inject, Injectable } from '@nestjs/common';
import type { Invite, InvitePreview, UserRole } from '@repo/shared';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Database } from '../database/client.js';
import { DB } from '../database/database.module.js';
import { invite, user } from '../database/schema/index.js';

const columns = {
  id: invite.id,
  email: invite.email,
  role: invite.role,
  createdAt: invite.createdAt,
  expiresAt: invite.expiresAt,
};

/** Neither accepted nor revoked; expired ones included. */
const open = and(isNull(invite.acceptedAt), isNull(invite.revokedAt));

/** Open and not yet expired: the link still works. */
const usable = (tokenHash: string) =>
  and(eq(invite.tokenHash, tokenHash), open, gt(invite.expiresAt, sql`now()`));

@Injectable()
export class InvitesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Open invites, newest first. */
  findOpen(): Promise<Invite[]> {
    return this.db
      .select(columns)
      .from(invite)
      .where(open)
      .orderBy(desc(invite.createdAt));
  }

  async emailHasAccount(email: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) = ${email}`);
    return Boolean(row);
  }

  /** Adds an invite; null when the email already has an open one. */
  async insert(values: {
    email: string;
    role: UserRole;
    tokenHash: string;
    invitedBy: string;
    expiresAt: Date;
  }): Promise<Invite | null> {
    const [row] = await this.db
      .insert(invite)
      .values(values)
      .onConflictDoNothing()
      .returning(columns);
    return row ?? null;
  }

  /** Revokes an open invite; false when none has that ID. */
  async revoke(id: string): Promise<boolean> {
    const rows = await this.db
      .update(invite)
      .set({ revokedAt: sql`now()` })
      .where(and(eq(invite.id, id), open))
      .returning({ id: invite.id });
    return rows.length > 0;
  }

  /** The invite a working link names, or null. */
  async findUsable(tokenHash: string): Promise<InvitePreview | null> {
    const [row] = await this.db
      .select({ email: invite.email, role: invite.role })
      .from(invite)
      .where(usable(tokenHash));
    return row ?? null;
  }

  /**
   * Marks a working link's invite accepted by the user `createUser` makes;
   * false when the link doesn't work. The row lock makes a second accept of the
   * same link wait, then find it used. `createUser` writes outside this
   * transaction, so its account stays if marking the invite then fails.
   */
  accept(
    tokenHash: string,
    createUser: (invite: InvitePreview) => Promise<string>,
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({ id: invite.id, email: invite.email, role: invite.role })
        .from(invite)
        .where(usable(tokenHash))
        .for('update');
      if (!row) return false;
      const userId = await createUser(row);
      await tx
        .update(invite)
        .set({ acceptedAt: sql`now()`, acceptedUserId: userId })
        .where(eq(invite.id, row.id));
      return true;
    });
  }
}
