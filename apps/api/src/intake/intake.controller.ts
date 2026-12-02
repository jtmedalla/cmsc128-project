import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { minutes, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  createdReportSchema,
  dashboardReportInputSchema,
  incidentTypeOptionSchema,
  webReportCreatedSchema,
  webReportInputSchema,
} from '@repo/shared';
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { Roles } from '../auth/roles.decorator.js';
import { IntakeService } from './intake.service.js';

class DashboardReportInputDto extends createZodDto(
  dashboardReportInputSchema,
) {}
class CreatedReportDto extends createZodDto(createdReportSchema) {}
class WebReportInputDto extends createZodDto(webReportInputSchema) {}
class WebReportCreatedDto extends createZodDto(webReportCreatedSchema) {}
class IncidentTypeOptionDto extends createZodDto(incidentTypeOptionSchema) {}

@Controller('intake')
export class IntakeController {
  constructor(private readonly intake: IntakeService) {}

  /** Logs a phone or radio report with the responder as its creator (FR38). */
  @Post('reports')
  @Roles(['responder', 'admin'])
  @ZodResponse({ status: 201, type: CreatedReportDto })
  async createReport(
    @Body() input: DashboardReportInputDto,
    @Session() session: UserSession,
  ) {
    const { id } = await this.intake.createDashboardReport(
      input,
      session.user.id,
    );
    return { id };
  }

  /**
   * Files a report from the public `/report` form (FR39). Rate limited per
   * IP, loose enough for residents sharing a carrier or barangay hall IP;
   * over the limit is a 429.
   */
  @Post('web-reports')
  @AllowAnonymous()
  @UseGuards(ThrottlerGuard)
  @Throttle({
    burst: { limit: 5, ttl: minutes(1) },
    hourly: { limit: 30, ttl: minutes(60) },
  })
  @ZodResponse({ status: 201, type: WebReportCreatedDto })
  async createWebReport(@Body() input: WebReportInputDto) {
    const { trackingToken } = await this.intake.createWebReport(input);
    return { trackingToken };
  }

  /** Public, for the dashboard and `/report` forms alike. */
  @Get('incident-types')
  @AllowAnonymous()
  @ZodResponse({ type: [IncidentTypeOptionDto] })
  incidentTypes() {
    return this.intake.incidentTypes();
  }
}
