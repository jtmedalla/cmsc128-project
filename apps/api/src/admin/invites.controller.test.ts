import {
  ConflictException,
  type INestApplication,
  NotFoundException,
} from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Invite } from '@repo/shared';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestAuth } from '../testing/auth.js';
import {
  InviteLinksController,
  InvitesController,
} from './invites.controller.js';
import { InvitesService } from './invites.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const invite: Invite = {
  id: '6f1c2b0e-8a4d-4c1e-9b7a-2d3e4f5a6b7c',
  email: 'new@example.com',
  role: 'responder',
  createdAt: new Date('2026-12-01T08:00:00.000Z'),
  expiresAt: new Date('2026-12-08T08:00:00.000Z'),
};
const encoded = {
  ...invite,
  createdAt: '2026-12-01T08:00:00.000Z',
  expiresAt: '2026-12-08T08:00:00.000Z',
};

describe('InvitesController', () => {
  const { auth, signUp } = createTestAuth();
  const service = {
    list: vi.fn(),
    create: vi.fn(),
    revoke: vi.fn(),
    preview: vi.fn(),
    accept: vi.fn(),
  };
  let app: INestApplication;
  let admin: { cookie: string; userId: string };
  let responder: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        AuthModule.forRoot({ auth }),
        ThrottlerModule.forRoot([{ name: 'burst', ttl: 60_000, limit: 100 }]),
      ],
      controllers: [InvitesController, InviteLinksController],
      providers: [
        { provide: InvitesService, useValue: service },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    admin = await signUp('admin@example.com', 'admin');
    responder = (await signUp('responder@example.com')).cookie;
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  describe('GET /admin/invites', () => {
    it('lists open invites with dates as ISO strings', async () => {
      service.list.mockResolvedValue([invite]);
      const res = await request(server())
        .get('/admin/invites')
        .set('Cookie', admin.cookie);
      expect(res.status).toBe(200);
      expect(res.body).toEqual([encoded]);
    });

    it('rejects responders', async () => {
      const res = await request(server())
        .get('/admin/invites')
        .set('Cookie', responder);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /admin/invites', () => {
    const post = (body: object, cookie = admin.cookie) =>
      request(server()).post('/admin/invites').set('Cookie', cookie).send(body);

    it('returns the invite and its link, as the acting admin', async () => {
      const url = 'https://migo.example/invite/tok';
      service.create.mockResolvedValue({ invite, url, email: 'sent' });
      const res = await post({ email: ' New@Example.com ', role: 'responder' });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ invite: encoded, url, email: 'sent' });
      expect(service.create).toHaveBeenCalledWith(
        { email: 'new@example.com', role: 'responder' },
        admin.userId,
      );
    });

    it('returns 409 when the email is taken', async () => {
      service.create.mockRejectedValue(new ConflictException());
      expect((await post({ email: invite.email, role: 'admin' })).status).toBe(
        409,
      );
    });

    it('returns 400 for a bad email or role', async () => {
      expect((await post({ email: 'nope', role: 'admin' })).status).toBe(400);
      expect((await post({ email: invite.email, role: 'owner' })).status).toBe(
        400,
      );
    });

    it('rejects responders', async () => {
      const res = await post({ email: invite.email, role: 'admin' }, responder);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /admin/invites/:id/revoke', () => {
    const revoke = (id: string, cookie = admin.cookie) =>
      request(server())
        .post(`/admin/invites/${id}/revoke`)
        .set('Cookie', cookie);

    it('revokes an open invite', async () => {
      service.revoke.mockResolvedValue(undefined);
      expect((await revoke(invite.id)).status).toBe(204);
      expect(service.revoke).toHaveBeenCalledWith(invite.id);
    });

    it('returns 404 for an unknown invite and 400 for a malformed ID', async () => {
      service.revoke.mockRejectedValue(new NotFoundException());
      expect((await revoke(invite.id)).status).toBe(404);
      expect((await revoke('nope')).status).toBe(400);
    });

    it('rejects responders', async () => {
      expect((await revoke(invite.id, responder)).status).toBe(403);
    });
  });

  describe('GET /invites/:token', () => {
    it('shows the invite without a session', async () => {
      service.preview.mockResolvedValue({ email: invite.email, role: 'admin' });
      const res = await request(server()).get('/invites/tok');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ email: invite.email, role: 'admin' });
    });

    it("returns 404 for a link that doesn't work", async () => {
      service.preview.mockRejectedValue(new NotFoundException());
      expect((await request(server()).get('/invites/tok')).status).toBe(404);
    });
  });

  describe('POST /invites/:token/accept', () => {
    const accept = (body: object) =>
      request(server()).post('/invites/tok/accept').send(body);
    const body = { name: 'Nia', password: 'password1234' };

    it('creates the account without a session', async () => {
      service.accept.mockResolvedValue(undefined);
      expect((await accept(body)).status).toBe(204);
      expect(service.accept).toHaveBeenCalledWith('tok', body);
    });

    it("returns 404 for a link that doesn't work and 409 for a taken email", async () => {
      service.accept.mockRejectedValueOnce(new NotFoundException());
      expect((await accept(body)).status).toBe(404);
      service.accept.mockRejectedValueOnce(new ConflictException());
      expect((await accept(body)).status).toBe(409);
    });

    it('returns 400 for a short password or blank name', async () => {
      expect((await accept({ ...body, password: 'short' })).status).toBe(400);
      expect((await accept({ ...body, name: ' ' })).status).toBe(400);
    });
  });
});
