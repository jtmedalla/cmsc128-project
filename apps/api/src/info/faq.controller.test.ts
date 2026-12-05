import type { INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { ZodSerializerInterceptor } from 'nestjs-zod';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestAuth } from '../testing/auth.js';
import { FaqController } from './faq.controller.js';
import { InfoRepository } from './info.repository.js';
import { InfoService } from './info.service.js';

vi.mock('../config/env.js', () => ({ env: {} }));

describe('GET /info/faq', () => {
  const { auth } = createTestAuth();
  const repository = { findActiveKnowledgeEntries: vi.fn() };
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule.forRoot({ auth })],
      controllers: [FaqController],
      providers: [
        InfoService,
        { provide: InfoRepository, useValue: repository },
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists active knowledge-base answers without a session', async () => {
    const entries = [
      {
        id: '00000000-0000-4000-8000-000000000001',
        title: 'Office hours and location',
        body: 'Open 24/7 for emergencies.',
        language: 'eng',
      },
    ];
    repository.findActiveKnowledgeEntries.mockResolvedValue(entries);

    const res = await request(app.getHttpServer()).get('/info/faq');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(entries);
  });
});
