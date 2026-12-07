import { Module } from '@nestjs/common';
import { ChannelsModule } from '../channels/channels.module.js';
import { FeedbackController } from './feedback.controller.js';
import { FeedbackRepository } from './feedback.repository.js';
import { FeedbackService } from './feedback.service.js';

/** Report confirmations, status replies and the public /status/:token lookup (EP2). */
@Module({
  imports: [ChannelsModule],
  controllers: [FeedbackController],
  providers: [FeedbackService, FeedbackRepository],
  exports: [FeedbackService],
})
export class FeedbackModule {}
