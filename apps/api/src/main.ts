import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { APP_NAME } from '@repo/shared';
import { AppModule } from './app.module.js';
import { env } from './config/env.js';

async function bootstrap() {
  // Better Auth parses its own bodies; AuthModule re-adds parsers for other routes.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    // One JSON object per line, so hosted log search can filter by field.
    ...(env.NODE_ENV === 'production' && {
      logger: new ConsoleLogger({ json: true }),
    }),
  });

  // Render's proxy sits in front, so rate limits key on the client's IP.
  app.set('trust proxy', 1);

  app.enableCors({ origin: env.WEB_URL, credentials: true });

  const openApiDoc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle(`${APP_NAME} API`)
      .setVersion('0.0.0')
      .build(),
  );
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(openApiDoc));

  await app.listen(env.PORT, env.HOST);
}

void bootstrap();
