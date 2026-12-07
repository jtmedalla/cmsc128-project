import { Module } from '@nestjs/common';
import { ChannelsModule } from '../channels/channels.module.js';
import { GeoModule } from '../geo/geo.module.js';
import { TriageModule } from '../triage/triage.module.js';
import { PlatformNameService } from './platform-name.service.js';
import { PrivacyNoticeService } from './privacy-notice.service.js';
import { ProfileChatService } from './profile-chat.service.js';
import { ResidentsController } from './residents.controller.js';
import { ResidentsRepository } from './residents.repository.js';
import { ResidentsService } from './residents.service.js';

@Module({
  imports: [ChannelsModule, GeoModule, TriageModule],
  controllers: [ResidentsController],
  providers: [
    ResidentsService,
    ResidentsRepository,
    ProfileChatService,
    PlatformNameService,
    PrivacyNoticeService,
  ],
  exports: [ResidentsService, ProfileChatService, PrivacyNoticeService],
})
export class ResidentsModule {}
