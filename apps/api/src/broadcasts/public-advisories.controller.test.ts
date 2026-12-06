import type { INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import type { PublicAdvisory, PublicAdvisoryPage } from '@repo/shared';
import { ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createTestAuth } from '../testing/auth.js';
import { BroadcastsService } from './broadcasts.service.js';
import { PublicAdvisoriesController } from './public-advisories.controller.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
const barangayId = '18a6d8d4-8e2c-4c77-a39a-9e90ed21b381';
const at = new Date('2026-10-29T08:30:00.000Z');

const advisory: PublicAdvisory = {
  id,
  title: 'Gale warning',
  messageBody: 'Stay clear of the shore.',
  sentAt: at,
  targetBarangays: [{ id: barangayId, name: 'Baybay Norte' }],
};
const page: PublicAdvisoryPage = {
  items: [advisory],
  page: 2,
  pageSize: 10,
  total: 11,
};

describe('/advisories', () => {
  const { auth } = createTestAuth();
  const broadcasts = {
    findPublishedAdvisoryPage: vi.fn(),
    findPublishedAdvisory: vi.fn(),
  };
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule.forRoot({ auth })],
      controllers: [PublicAdvisoriesController],
      providers: [
        { provide: BroadcastsService, useValue: broadcasts },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    broadcasts.findPublishedAdvisoryPage.mockReset();
    broadcasts.findPublishedAdvisory.mockReset();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists published advisories without a session', async () => {
    broadcasts.findPublishedAdvisoryPage.mockResolvedValue(page);

    const res = await request(app.getHttpServer()).get('/advisories');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ...page,
      items: [{ ...advisory, sentAt: at.toISOString() }],
    });
    expect(broadcasts.findPublishedAdvisoryPage).toHaveBeenCalledWith({
      page: 1,
    });
  });

  it('filters the list by barangay', async () => {
    broadcasts.findPublishedAdvisoryPage.mockResolvedValue({
      ...page,
      page: 1,
    });

    const res = await request(app.getHttpServer()).get(
      `/advisories?barangay=${barangayId}`,
    );

    expect(res.status).toBe(200);
    expect(broadcasts.findPublishedAdvisoryPage).toHaveBeenCalledWith({
      page: 1,
      barangay: barangayId,
    });
  });

  it('returns 400 for an invalid page', async () => {
    const res = await request(app.getHttpServer()).get('/advisories?page=0');

    expect(res.status).toBe(400);
    expect(broadcasts.findPublishedAdvisoryPage).not.toHaveBeenCalled();
  });

  it('returns 400 for a malformed barangay', async () => {
    const res = await request(app.getHttpServer()).get(
      '/advisories?barangay=not-an-id',
    );

    expect(res.status).toBe(400);
    expect(broadcasts.findPublishedAdvisoryPage).not.toHaveBeenCalled();
  });

  it('returns one published advisory without a session', async () => {
    broadcasts.findPublishedAdvisory.mockResolvedValue(advisory);

    const res = await request(app.getHttpServer()).get(`/advisories/${id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...advisory, sentAt: at.toISOString() });
    expect(broadcasts.findPublishedAdvisory).toHaveBeenCalledWith(id);
  });

  it('returns 404 when the advisory is not published', async () => {
    broadcasts.findPublishedAdvisory.mockResolvedValue(null);

    const res = await request(app.getHttpServer()).get(`/advisories/${id}`);

    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed advisory ID', async () => {
    const res = await request(app.getHttpServer()).get('/advisories/not-an-id');

    expect(res.status).toBe(400);
    expect(broadcasts.findPublishedAdvisory).not.toHaveBeenCalled();
  });
});
