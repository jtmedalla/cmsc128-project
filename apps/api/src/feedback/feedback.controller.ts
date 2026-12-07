import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { minutes, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  reportStatusViewSchema,
  trackingTokenParamsSchema,
} from '@repo/shared';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { FeedbackService } from './feedback.service.js';

class TrackingTokenParamsDto extends createZodDto(trackingTokenParamsSchema) {}
class ReportStatusViewDto extends createZodDto(reportStatusViewSchema, {
  codec: true,
}) {}

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  /**
   * A report's status for the public `/status/:token` page (FR13). The token
   * is the only key, so this is anonymous; rate limited per IP so tokens
   * can't be tried in bulk.
   */
  @Get('status/:token')
  @AllowAnonymous()
  @UseGuards(ThrottlerGuard)
  @Throttle({
    burst: { limit: 30, ttl: minutes(1) },
    hourly: { limit: 300, ttl: minutes(60) },
  })
  @ZodResponse({ type: ReportStatusViewDto })
  status(@Param() { token }: TrackingTokenParamsDto) {
    return this.feedback.getStatus(token);
  }
}
