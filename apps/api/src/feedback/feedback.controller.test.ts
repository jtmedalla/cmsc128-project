import { Test } from '@nestjs/testing';
import { type INestApplication, NotFoundException } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerModule } from '@nestjs/throttler';
import type { ReportStatusView } from '@repo/shared';
import { AuthModule } from '@thallesp/nestjs-better-auth';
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
import { FeedbackController } from './feedback.controller.js';
import { FeedbackService } from './feedback.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const view: ReportStatusView = {
  status: 'dispatched',
  cancelledByResident: false,
  incidentType: { code: 'fire', name: 'Fire' },
  barangay: { name: 'Baybay Norte' },
  submittedAt: new Date('2026-12-01T02:00:00.000Z'),
  updatedAt: new Date('2026-12-01T02:10:00.000Z'),
  history: [
    { status: 'validated', at: new Date('2026-12-01T02:05:00.000Z') },
    { status: 'dispatched', at: new Date('2026-12-01T02:10:00.000Z') },
  ],
};

describe('GET /feedback/status/:token', () => {
  const { auth } = createTestAuth();
  let app: INestApplication;
  const feedback = { getStatus: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        AuthModule.forRoot({ auth }),
        ThrottlerModule.forRoot([
          { name: 'burst', ttl: 60_000, limit: 60 },
          { name: 'hourly', ttl: 3_600_000, limit: 600 },
        ]),
      ],
      controllers: [FeedbackController],
      providers: [
        { provide: FeedbackService, useValue: feedback },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    await app.init();
  });

  beforeEach(() => {
    feedback.getStatus.mockReset();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the status without a session, with ISO dates', async () => {
    feedback.getStatus.mockResolvedValue(view);

    const res = await request(app.getHttpServer()).get(
      '/feedback/status/abc_DEF-123',
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'dispatched',
      cancelledByResident: false,
      incidentType: { code: 'fire', name: 'Fire' },
      barangay: { name: 'Baybay Norte' },
      submittedAt: '2026-12-01T02:00:00.000Z',
      updatedAt: '2026-12-01T02:10:00.000Z',
      history: [
        { status: 'validated', at: '2026-12-01T02:05:00.000Z' },
        { status: 'dispatched', at: '2026-12-01T02:10:00.000Z' },
      ],
    });
    expect(feedback.getStatus).toHaveBeenCalledWith('abc_DEF-123');
  });

  it('returns 404 for an unknown token', async () => {
    feedback.getStatus.mockRejectedValue(new NotFoundException());

    const res = await request(app.getHttpServer()).get(
      '/feedback/status/unknown',
    );

    expect(res.status).toBe(404);
  });

  it('returns 400 for a token that could never exist', async () => {
    const res = await request(app.getHttpServer()).get(
      '/feedback/status/not%20a%20token',
    );

    expect(res.status).toBe(400);
    expect(feedback.getStatus).not.toHaveBeenCalled();
  });
});
