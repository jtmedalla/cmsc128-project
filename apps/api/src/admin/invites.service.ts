import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  INVITE_TTL_DAYS,
  type Invite,
  type InviteAccept,
  type InviteCreate,
  type InviteCreated,
  type InvitePreview,
  type UserRole,
} from '@repo/shared';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import type { auth } from '../auth/auth.js';
import { env } from '../config/env.js';
import { Mailer } from '../mail/mailer.js';
import { InvitesRepository } from './invites.repository.js';

/** Only the token's hash is stored, so a leaked database can't sign anyone up. */
export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const DAY_MS = 24 * 60 * 60 * 1000;

const INVALID_LINK = 'This invite link is invalid, expired or already used';

function inviteEmail(to: string, role: UserRole, url: string) {
  const as = role === 'admin' ? 'an admin' : 'a responder';
  return {
    to,
    subject: 'Your invite to the MIGO dashboard',
    text: [
      `You're invited to the MIGO dashboard of MDRRMO Miagao as ${as}.`,
      `Set your name and password here: ${url}`,
      `The link works once, for ${INVITE_TTL_DAYS} days. If you weren't expecting this, ignore this email.`,
    ].join('\n\n'),
    html: [
      `<p>You're invited to the MIGO dashboard of MDRRMO Miagao as ${as}.</p>`,
      `<p><a href="${url}">Set your name and password</a></p>`,
      `<p>The link works once, for ${INVITE_TTL_DAYS} days. If you weren't expecting this, ignore this email.</p>`,
    ].join(''),
  };
}

@Injectable()
export class InvitesService {
  constructor(
    private readonly repository: InvitesRepository,
    private readonly authService: AuthService<typeof auth>,
    private readonly mailer: Mailer,
  ) {}

  list(): Promise<Invite[]> {
    return this.repository.findOpen();
  }

  /**
   * Invites an email that has no account and no open invite, and emails the
   * link when email is set up. The link carries the only copy of the token,
   * so it can't be shown again; a failed email never undoes the invite.
   */
  async create(
    { email, role }: InviteCreate,
    invitedBy: string,
  ): Promise<InviteCreated> {
    if (await this.repository.emailHasAccount(email)) {
      throw new ConflictException('This email already has an account');
    }
    const token = randomBytes(32).toString('base64url');
    const invite = await this.repository.insert({
      email,
      role,
      tokenHash: hashToken(token),
      invitedBy,
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * DAY_MS),
    });
    if (!invite) {
      throw new ConflictException(
        'This email already has an invite. Revoke it to send a new one.',
      );
    }
    const url = `${env.WEB_URL}/invite/${token}`;
    const { status } = await this.mailer.send(inviteEmail(email, role, url));
    return { invite, url, email: status };
  }

  async revoke(id: string): Promise<void> {
    if (!(await this.repository.revoke(id))) {
      throw new NotFoundException('Invite not found');
    }
  }

  async preview(token: string): Promise<InvitePreview> {
    const invite = await this.repository.findUsable(hashToken(token));
    if (!invite) throw new NotFoundException(INVALID_LINK);
    return invite;
  }

  /** Creates the invitee's account with the invited email and role. */
  async accept(token: string, { name, password }: InviteAccept) {
    const accepted = await this.repository.accept(
      hashToken(token),
      async ({ email, role }) => {
        try {
          const { user } = await this.authService.api.createUser({
            body: { email, password, name, role },
          });
          return user.id;
        } catch (error) {
          if (
            error instanceof APIError &&
            error.body?.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
          ) {
            throw new ConflictException('This email already has an account');
          }
          throw error;
        }
      },
    );
    if (!accepted) throw new NotFoundException(INVALID_LINK);
  }
}
