import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import {
  broadcastIdParamsSchema,
  publicAdvisoryPageQuerySchema,
  publicAdvisoryPageSchema,
  publicAdvisorySchema,
} from '@repo/shared';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { BroadcastsService } from './broadcasts.service.js';

class PublicAdvisoryDto extends createZodDto(publicAdvisorySchema, {
  codec: true,
}) {}
class PublicAdvisoryPageDto extends createZodDto(publicAdvisoryPageSchema, {
  codec: true,
}) {}
class BroadcastIdParamsDto extends createZodDto(broadcastIdParamsSchema) {}
class PublicAdvisoryPageQueryDto extends createZodDto(
  publicAdvisoryPageQuerySchema,
) {}

/** The anonymous advisory pages; only published, sent advisories are visible. */
@AllowAnonymous()
@Controller('advisories')
export class PublicAdvisoriesController {
  constructor(private readonly broadcasts: BroadcastsService) {}

  @Get()
  @ZodResponse({ type: PublicAdvisoryPageDto })
  list(@Query() query: PublicAdvisoryPageQueryDto) {
    return this.broadcasts.findPublishedAdvisoryPage(query);
  }

  @Get(':id')
  @ZodResponse({ type: PublicAdvisoryDto })
  async findOne(@Param() { id }: BroadcastIdParamsDto) {
    const advisory = await this.broadcasts.findPublishedAdvisory(id);
    if (!advisory) throw new NotFoundException('Advisory not found');
    return advisory;
  }
}
