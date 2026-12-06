import { Module } from '@nestjs/common';
import { GeoModule } from '../geo/geo.module.js';
import { ProfileChatService } from './profile-chat.service.js';
import { ResidentsController } from './residents.controller.js';
import { ResidentsRepository } from './residents.repository.js';
import { ResidentsService } from './residents.service.js';

@Module({
  imports: [GeoModule],
  controllers: [ResidentsController],
  providers: [ResidentsService, ResidentsRepository, ProfileChatService],
  exports: [ResidentsService, ProfileChatService],
})
export class ResidentsModule {}
