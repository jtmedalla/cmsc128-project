import { ConflictException, NotFoundException } from '@nestjs/common';
import type { InvitePreview } from '@repo/shared';
import { APIError } from 'better-auth/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mailer } from '../mail/mailer.js';
import type { InvitesRepository } from './invites.repository.js';
import { hashToken, InvitesService } from './invites.service.js';

vi.mock('../config/env.js', () => ({
  env: { WEB_URL: 'https://migo.example' },
}));

const invite = {
  id: '6f1c2b0e-8a4d-4c1e-9b7a-2d3e4f5a6b7c',
  email: 'new@example.com',
  role: 'responder' as const,
  createdAt: new Date(),
  expiresAt: new Date(),
};

describe('InvitesService', () => {
  const repository = {
    emailHasAccount: vi.fn(),
    insert: vi.fn(),
    accept: vi.fn(),
  };
  const createUser = vi.fn();
  const mailer = { send: vi.fn() };
  const service = new InvitesService(
    repository as unknown as InvitesRepository,
    { api: { createUser } } as never,
    mailer as unknown as Mailer,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    repository.emailHasAccount.mockResolvedValue(false);
    repository.insert.mockResolvedValue(invite);
    mailer.send.mockResolvedValue({ status: 'sent' });
  });

  describe('create', () => {
    it('links to a token whose hash is all it stores', async () => {
      const { url } = await service.create(
        { email: invite.email, role: 'responder' },
        'admin-1',
      );
      const token = url.match(/^https:\/\/migo\.example\/invite\/(.+)$/)![1]!;
      const stored = repository.insert.mock.calls[0]![0];
      expect(stored.tokenHash).toBe(hashToken(token));
      expect(stored.tokenHash).not.toContain(token);
      expect(stored.invitedBy).toBe('admin-1');
    });

    it('emails the link to the invitee', async () => {
      const created = await service.create(
        { email: invite.email, role: 'responder' },
        'admin-1',
      );
      expect(created.email).toBe('sent');
      const [mail] = mailer.send.mock.calls[0]!;
      expect(mail.to).toBe(invite.email);
      expect(mail.text).toContain(created.url);
    });

    it.each(['disabled', 'failed'] as const)(
      'still creates the invite when email is %s',
      async (status) => {
        mailer.send.mockResolvedValue({ status, error: new Error('x') });
        const created = await service.create(
          { email: invite.email, role: 'responder' },
          'admin-1',
        );
        expect(created).toMatchObject({ invite, email: status });
      },
    );

    it('rejects an email that has an account', async () => {
      repository.emailHasAccount.mockResolvedValue(true);
      await expect(
        service.create({ email: invite.email, role: 'admin' }, 'admin-1'),
      ).rejects.toThrow(ConflictException);
      expect(repository.insert).not.toHaveBeenCalled();
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('rejects an email with an open invite', async () => {
      repository.insert.mockResolvedValue(null);
      await expect(
        service.create({ email: invite.email, role: 'admin' }, 'admin-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('accept', () => {
    /** Runs the repository's callback as if the link works. */
    const linkWorks = () =>
      repository.accept.mockImplementation(
        async (
          _hash: string,
          create: (i: InvitePreview) => Promise<string>,
        ) => {
          await create({ email: invite.email, role: 'admin' });
          return true;
        },
      );

    it('creates the account with the invited email and role', async () => {
      linkWorks();
      createUser.mockResolvedValue({ user: { id: 'u9' } });
      await service.accept('tok', { name: 'Nia', password: 'password1234' });
      expect(repository.accept.mock.calls[0]![0]).toBe(hashToken('tok'));
      expect(createUser).toHaveBeenCalledWith({
        body: {
          email: invite.email,
          role: 'admin',
          name: 'Nia',
          password: 'password1234',
        },
      });
    });

    it('rejects a link that no longer works', async () => {
      repository.accept.mockResolvedValue(false);
      await expect(
        service.accept('tok', { name: 'Nia', password: 'password1234' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects an email that got an account since the invite', async () => {
      linkWorks();
      createUser.mockRejectedValue(
        APIError.from('BAD_REQUEST', {
          code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
          message: 'User already exists',
        }),
      );
      await expect(
        service.accept('tok', { name: 'Nia', password: 'password1234' }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
