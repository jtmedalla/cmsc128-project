import { Body, Controller, Get, Post } from '@nestjs/common';
import { advisoryCreateSchema, broadcastSummarySchema } from '@repo/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { Roles } from '../auth/roles.decorator.js';
import { BroadcastsService } from './broadcasts.service.js';

class BroadcastSummaryDto extends createZodDto(broadcastSummarySchema, {
  codec: true,
}) {}
class AdvisoryCreateDto extends createZodDto(advisoryCreateSchema) {}

@Roles(['responder', 'admin'])
@Controller('broadcasts')
export class BroadcastsController {
  constructor(private readonly broadcasts: BroadcastsService) {}

  @Post('advisories')
  @ZodResponse({ status: 201, type: BroadcastSummaryDto })
  createAdvisory(
    @Body() input: AdvisoryCreateDto,
    @Session() session: UserSession,
  ) {
    return this.broadcasts.createAdvisory(input, session.user.id);
  }

  @Get(['advisories', 'advisories/recent'])
  @ZodResponse({ type: [BroadcastSummaryDto] })
  findRecentAdvisories() {
    return this.broadcasts.findRecentAdvisories();
  }
}
