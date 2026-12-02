import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ThrottlerModule } from '@nestjs/throttler';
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
import { IntakeController } from './intake.controller.js';
import { IntakeService } from './intake.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';

describe('/intake/reports', () => {
  const { auth, signUp } = createTestAuth();
  let app: INestApplication;
  let cookie: string;
  let userId: string;
  const intake = {
    createDashboardReport: vi.fn(),
    createWebReport: vi.fn(),
    incidentTypes: vi.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        AuthModule.forRoot({ auth }),
        ThrottlerModule.forRoot([
          { name: 'burst', ttl: 60_000, limit: 60 },
          { name: 'hourly', ttl: 3_600_000, limit: 600 },
        ]),
      ],
      controllers: [IntakeController],
      providers: [
        { provide: IntakeService, useValue: intake },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
        { provide: APP_PIPE, useClass: ZodValidationPipe },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    // As in main.ts, so each test can be its own client.
    (app as NestExpressApplication).set('trust proxy', 1);
    await app.init();
    ({ cookie, userId } = await signUp('responder@example.com'));
  });

  beforeEach(() => {
    intake.createDashboardReport.mockReset();
    intake.createWebReport.mockReset();
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates the report with the signed-in responder as its creator', async () => {
    intake.createDashboardReport.mockResolvedValue({
      id,
      trackingToken: 'token',
    });

    const res = await request(app.getHttpServer())
      .post('/intake/reports')
      .set('Cookie', cookie)
      .send({ severity: 'high', locationText: 'Santillan Street' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id });
    expect(intake.createDashboardReport).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'high' }),
      userId,
    );
  });

  it('returns 400 for an invalid report', async () => {
    const res = await request(app.getHttpServer())
      .post('/intake/reports')
      .set('Cookie', cookie)
      .send({ severity: 'extreme' });

    expect(res.status).toBe(400);
    expect(intake.createDashboardReport).not.toHaveBeenCalled();
  });

  describe('POST /intake/web-reports', () => {
    /** From its own IP, so rate limits don't carry between tests. */
    const submit = (ip: string, body: object) =>
      request(app.getHttpServer())
        .post('/intake/web-reports')
        .set('X-Forwarded-For', ip)
        .send(body);

    it('files the report without a session and returns its tracking token', async () => {
      intake.createWebReport.mockResolvedValue({ id, trackingToken: 'tok' });

      const res = await submit('203.0.113.1', {
        contactNumber: '+63 917 123 4567',
        severity: 'high',
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ trackingToken: 'tok' });
      expect(intake.createWebReport).toHaveBeenCalledWith(
        expect.objectContaining({
          contactNumber: '09171234567',
          severity: 'high',
        }),
      );
    });

    it('returns 400 without a contact number', async () => {
      const res = await submit('203.0.113.2', { severity: 'high' });

      expect(res.status).toBe(400);
      expect(intake.createWebReport).not.toHaveBeenCalled();
    });

    it('returns 429 once a client is over the limit', async () => {
      intake.createWebReport.mockResolvedValue({ id, trackingToken: 'tok' });
      const send = () =>
        submit('203.0.113.3', { contactNumber: '09171234567' });

      for (let i = 0; i < 5; i++) await send();
      const res = await send();

      expect(res.status).toBe(429);
      expect(intake.createWebReport).toHaveBeenCalledTimes(5);
    });
  });
});
