import { z } from 'zod';
import { stringToDate } from '../codecs.js';
import { userRoleSchema } from '../enums.js';

/** How long an invite link works. */
export const INVITE_TTL_DAYS = 7;

/**
 * An invite not yet accepted or revoked. An expired one still holds its email
 * until an admin revokes it.
 */
export const inviteSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: userRoleSchema,
  createdAt: stringToDate,
  expiresAt: stringToDate,
});
export type Invite = z.output<typeof inviteSchema>;

export const inviteIdParamsSchema = z.object({ id: z.uuid() });

export const inviteCreateSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email address')),
  role: userRoleSchema,
});
export type InviteCreate = z.infer<typeof inviteCreateSchema>;

/**
 * Whether the link was emailed: `disabled` when email isn't set up, `failed`
 * when the send didn't go through. The invite exists either way.
 */
export const inviteEmailStatusSchema = z.enum(['sent', 'disabled', 'failed']);
export type InviteEmailStatus = z.infer<typeof inviteEmailStatusSchema>;

/** A new invite and its link, which is shown only this once. */
export const inviteCreatedSchema = z.object({
  invite: inviteSchema,
  url: z.url(),
  email: inviteEmailStatusSchema,
});
export type InviteCreated = z.output<typeof inviteCreatedSchema>;

export const inviteTokenParamsSchema = z.object({
  token: z.string().min(1).max(100),
});

/** What the invite page shows before the invitee sets up their account. */
export const invitePreviewSchema = z.object({
  email: z.string(),
  role: userRoleSchema,
});
export type InvitePreview = z.infer<typeof invitePreviewSchema>;

/** Better Auth's default password bounds. */
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(128, 'Use at most 128 characters');

export const inviteAcceptSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  password: passwordSchema,
});
export type InviteAccept = z.infer<typeof inviteAcceptSchema>;
