import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { minutes, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  inviteAcceptSchema,
  inviteCreatedSchema,
  inviteCreateSchema,
  inviteIdParamsSchema,
  invitePreviewSchema,
  inviteSchema,
  inviteTokenParamsSchema,
} from '@repo/shared';
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { Roles } from '../auth/roles.decorator.js';
import { InvitesService } from './invites.service.js';

class InviteDto extends createZodDto(inviteSchema, { codec: true }) {}
class InviteCreateDto extends createZodDto(inviteCreateSchema) {}
class InviteCreatedDto extends createZodDto(inviteCreatedSchema, {
  codec: true,
}) {}
class InviteIdParamsDto extends createZodDto(inviteIdParamsSchema) {}
class InviteTokenParamsDto extends createZodDto(inviteTokenParamsSchema) {}
class InvitePreviewDto extends createZodDto(invitePreviewSchema) {}
class InviteAcceptDto extends createZodDto(inviteAcceptSchema) {}

@Roles(['admin'])
@Controller('admin/invites')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get()
  @ZodResponse({ type: [InviteDto] })
  list() {
    return this.invites.list();
  }

  /** 409 when the email has an account or an open invite. */
  @Post()
  @ZodResponse({ status: 201, type: InviteCreatedDto })
  create(@Body() body: InviteCreateDto, @Session() session: UserSession) {
    return this.invites.create(body, session.user.id);
  }

  @Post(':id/revoke')
  @HttpCode(204)
  revoke(@Param() { id }: InviteIdParamsDto) {
    return this.invites.revoke(id);
  }
}

/**
 * The invitee's side: no session yet, so public. Throttled per IP, as each
 * call checks a token.
 */
@AllowAnonymous()
@UseGuards(ThrottlerGuard)
@Throttle({ burst: { limit: 10, ttl: minutes(1) } })
@Controller('invites')
export class InviteLinksController {
  constructor(private readonly invites: InvitesService) {}

  /** 404 for a link that's unknown, expired, revoked or used. */
  @Get(':token')
  @ZodResponse({ type: InvitePreviewDto })
  preview(@Param() { token }: InviteTokenParamsDto) {
    return this.invites.preview(token);
  }

  /** Creates the account; 404 like `preview`, 409 if the email has one. */
  @Post(':token/accept')
  @HttpCode(204)
  accept(
    @Param() { token }: InviteTokenParamsDto,
    @Body() body: InviteAcceptDto,
  ) {
    return this.invites.accept(token, body);
  }
}
