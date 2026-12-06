import { Module } from '@nestjs/common';
import { FeedbackModule } from '../feedback/feedback.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportInsightsService } from './report-insights.service.js';
import { ReportsService } from './reports.service.js';
import { TriageRepository } from './triage.repository.js';

@Module({
  imports: [FeedbackModule, RealtimeModule],
  controllers: [ReportsController],
  providers: [ReportsService, ReportInsightsService, TriageRepository],
  exports: [ReportsService],
})
export class TriageModule {}
