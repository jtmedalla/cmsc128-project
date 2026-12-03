import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import type { AdvisoryCreate, BroadcastSummary } from '@repo/shared';
import { ZodSerializerInterceptor } from 'nestjs-zod';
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
import { BroadcastsController } from './broadcasts.controller.js';
import { BroadcastsService } from './broadcasts.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

const id = '0b9a3f4e-8c1d-4e2a-9f6b-1c2d3e4f5a6b';
const at = new Date('2026-10-29T08:30:00.000Z');

const advisory: BroadcastSummary = {
  id,
  kind: 'advisory',
  messageBody: 'Prepare for possible evacuation.',
  sentAt: at,
  createdBy: { id: 'responder-1', name: 'Maria Santos' },
  deliveries: { queued: 1, sent: 12, failed: 2, outside_window: 0 },
};

describe('/broadcasts/advisories', () => {
  let app: INestApplication;
  const broadcasts = {
    createAdvisory: vi.fn(),
    findRecentAdvisories: vi.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BroadcastsController],
      providers: [
        { provide: BroadcastsService, useValue: broadcasts },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, { session: { user: { id: 'responder-1' } } });
      next();
    });
    await app.init();
  });

  beforeEach(() => {
    broadcasts.createAdvisory.mockReset();
    broadcasts.findRecentAdvisories.mockReset();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(['/broadcasts/advisories', '/broadcasts/advisories/recent'])(
    'returns recent advisories from %s',
    async (path) => {
      broadcasts.findRecentAdvisories.mockResolvedValue([advisory]);

      const res = await request(app.getHttpServer()).get(path);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([
        {
          ...advisory,
          sentAt: at.toISOString(),
        },
      ]);
    },
  );

  it('creates an advisory and returns the persisted delivery counts', async () => {
    broadcasts.createAdvisory.mockResolvedValue(advisory);
    const input: AdvisoryCreate = {
      title: 'Gale warning',
      message: 'Stay clear of the shore.',
      targetBarangayIds: [],
      targetHazards: ['storm_surge'],
      targetLandTypes: ['coastal'],
    };

    const res = await request(app.getHttpServer())
      .post('/broadcasts/advisories')
      .send(input);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ...advisory, sentAt: at.toISOString() });
    expect(broadcasts.createAdvisory).toHaveBeenCalledWith(
      input,
      'responder-1',
    );
  });
});
