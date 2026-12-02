import { Module } from '@nestjs/common';
import { ChannelsModule } from '../channels/channels.module.js';
import { env } from '../config/env.js';
import { GeoModule } from '../geo/geo.module.js';
import { InfoModule } from '../info/info.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { TriageModule } from '../triage/triage.module.js';
import { ChatIntakeService } from './chat-intake.service.js';
import { MESSAGE_CLASSIFIER, UnavailableClassifier } from './classifier.js';
import { GeminiClassifier } from './gemini-classifier.js';
import { IntakeController } from './intake.controller.js';
import { IntakeRepository } from './intake.repository.js';
import { IntakeService } from './intake.service.js';

@Module({
  imports: [
    ChannelsModule,
    GeoModule,
    InfoModule,
    RealtimeModule,
    TriageModule,
  ],
  controllers: [IntakeController],
  providers: [
    IntakeService,
    IntakeRepository,
    ChatIntakeService,
    {
      provide: MESSAGE_CLASSIFIER,
      useClass: env.GOOGLE_GENERATIVE_AI_API_KEY
        ? GeminiClassifier
        : UnavailableClassifier,
    },
  ],
})
export class IntakeModule {}
