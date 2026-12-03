import { Controller, Get } from '@nestjs/common';
import { faqEntrySchema } from '@repo/shared';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { InfoService } from './info.service.js';

class FaqEntryDto extends createZodDto(faqEntrySchema) {}

@Controller('info/faq')
export class FaqController {
  constructor(private readonly info: InfoService) {}

  /** Every active knowledge-base answer, for `/faq` (FR17). */
  @Get()
  @AllowAnonymous()
  @ZodResponse({ type: [FaqEntryDto] })
  list() {
    return this.info.faq();
  }
}
