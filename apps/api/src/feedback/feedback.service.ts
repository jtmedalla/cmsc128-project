import { Injectable, NotFoundException } from '@nestjs/common';
import type { ReportStatusView } from '@repo/shared';
import { env } from '../config/env.js';
import { EMERGENCY_LINE } from '../info/info.service.js';
import { FeedbackRepository } from './feedback.repository.js';

export const CONFIRMED_REPLY =
  'Your report is submitted. Responders have it and may call you for details. Send more details anytime.';

/**
 * Tells residents their report landed and how it's going (EP2): the chat
 * confirmation, status replies and messages, and the public status page.
 */
@Injectable()
export class FeedbackService {
  constructor(private readonly repository: FeedbackRepository) {}

  /** A report as `/status/:token` shows it. Unknown tokens are a 404. */
  async getStatus(token: string): Promise<ReportStatusView> {
    const view = await this.repository.findStatusByToken(token);
    if (!view) throw new NotFoundException('Report not found');
    return view;
  }

  /**
   * The chat reply once a resident confirms their report (FR11): that it
   * reached MDRRMO, its status link and the hotline.
   */
  async confirmReport(reportId: string): Promise<string> {
    const link = await this.repository.findReportLink(reportId);
    return [
      CONFIRMED_REPLY,
      ...(link ? [`Track it here: ${statusUrl(link.trackingToken)}`] : []),
      EMERGENCY_LINE,
    ].join('\n');
  }
}

/** The report's public status page. */
export function statusUrl(token: string) {
  return new URL(`/status/${token}`, env.WEB_URL).toString();
}
