import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Body,
  Req,
  Inject,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator } from '@onebridge/shared';
import type { Block } from '@onebridge/api-contracts';
import { ModerationService } from '../application/moderation.service.js';
import { REQUEST_AUTHENTICATOR } from './reports.controller.js';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

@Controller()
export class BlocksController {
  constructor(
    private readonly moderationService: ModerationService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async auth(req: RequestLike): Promise<string> {
    try {
      const caller = await this.authenticator.authenticate(req.headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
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

  @Post('blocks')
  @HttpCode(HttpStatus.CREATED)
  async blockMember(
    @Body() body: { blockedPersonId: string; reason?: string },
    @Req() req: RequestLike
  ): Promise<Block> {
    const callerPersonId = await this.auth(req);
    return this.moderationService.blockMember(callerPersonId, body.blockedPersonId, body.reason);
  }

  @Delete('blocks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unblockMember(@Param('id') id: string, @Req() req: RequestLike): Promise<void> {
    const callerPersonId = await this.auth(req);
    await this.moderationService.unblockMember(callerPersonId, id);
  }

  @Get('me/blocks')
  async listMyBlocks(@Req() req: RequestLike): Promise<{ items: Block[] }> {
    const callerPersonId = await this.auth(req);
    const items = await this.moderationService.listMyBlocks(callerPersonId);
    return { items };
  }
}
