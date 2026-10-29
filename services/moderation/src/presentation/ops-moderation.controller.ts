import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Req,
  Inject,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthenticationError,
  RequestAuthenticator,
  assertPlatformRole,
  PlatformRole,
} from '@onebridge/shared';
import type {
  CreateModerationAction,
  ModerationAction,
  ModerationQueuePage,
  Appeal,
} from '@onebridge/api-contracts';
import { ModerationService } from '../application/moderation.service.js';
import { REQUEST_AUTHENTICATOR } from './reports.controller.js';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

@Controller()
export class OpsModerationController {
  constructor(
    private readonly moderationService: ModerationService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async auth(req: RequestLike, requiredPlatformRoles?: PlatformRole[]): Promise<string> {
    try {
      const caller = await this.authenticator.authenticate(req.headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }

      if (requiredPlatformRoles && requiredPlatformRoles.length > 0) {
        assertPlatformRole(caller.platformRoles, requiredPlatformRoles);
      }

      return caller.personId;
    } catch (err) {
      if (err instanceof AuthenticationError) {
        throw new UnauthorizedException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Unauthorized',
          status: 401,
          detail: 'Sign in to continue.',
        });
      }
      throw err;
    }
  }

  @Get('ops/moderation/queue')
  async getQueue(
    @Query('status') status: string | undefined,
    @Query('priority') priority: string | undefined,
    @Query('page') page: string | undefined,
    @Query('limit') limit: string | undefined,
    @Req() req: RequestLike
  ): Promise<ModerationQueuePage> {
    await this.auth(req, ['ops_reviewer']);
    return this.moderationService.getModerationQueue({
      status,
      priority,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Post('ops/moderation/actions')
  @HttpCode(HttpStatus.CREATED)
  async recordAction(
    @Body() body: CreateModerationAction,
    @Req() req: RequestLike
  ): Promise<ModerationAction> {
    const reviewerId = await this.auth(req, ['ops_reviewer']);
    return this.moderationService.recordModerationAction(reviewerId, body);
  }

  @Post('appeals')
  @HttpCode(HttpStatus.CREATED)
  async submitAppeal(
    @Body() body: { moderationActionId: string; reason: string },
    @Req() req: RequestLike
  ): Promise<Appeal> {
    const callerPersonId = await this.auth(req);
    return this.moderationService.submitAppeal(callerPersonId, body.moderationActionId, body.reason);
  }

  @Post('ops/moderation/appeals/:id/decide')
  @HttpCode(HttpStatus.OK)
  async decideAppeal(
    @Param('id') id: string,
    @Body() body: { decision: 'approved' | 'rejected'; notes?: string },
    @Req() req: RequestLike
  ): Promise<Appeal> {
    const reviewerId = await this.auth(req, ['ops_reviewer']);
    return this.moderationService.decideAppeal(reviewerId, id, body.decision, body.notes);
  }
}
