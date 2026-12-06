import { Injectable, NotFoundException } from '@nestjs/common';
import type { ReportStatusView } from '@repo/shared';
import { FeedbackRepository } from './feedback.repository.js';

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
}
