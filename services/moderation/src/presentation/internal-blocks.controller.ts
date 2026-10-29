import {
  Controller,
  Get,
  Param,
  Query,
  Headers,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { ModerationService } from '../application/moderation.service.js';

export const MODERATION_INTERNAL_KEY = 'MODERATION_INTERNAL_KEY';

@Controller('internal/blocks')
export class InternalBlocksController {
  constructor(
    private readonly moderationService: ModerationService,
    @Inject(MODERATION_INTERNAL_KEY) private readonly serviceKey: string
  ) {}

  private assertServiceKey(headerKey?: string) {
    if (!headerKey || headerKey !== this.serviceKey) {
      throw new UnauthorizedException('Invalid service key');
    }
  }

  @Get('check')
  async checkBilateralBlock(
    @Query('personA') personA: string,
    @Query('personB') personB: string,
    @Headers('x-service-key') headerKey?: string
  ): Promise<{ isBlocked: boolean }> {
    this.assertServiceKey(headerKey);
    const isBlocked = await this.moderationService.isBilateralBlocked(personA, personB);
    return { isBlocked };
  }

  @Get('user/:personId')
  async getBlockedIds(
    @Param('personId') personId: string,
    @Headers('x-service-key') headerKey?: string
  ): Promise<{ blockedIds: string[] }> {
    this.assertServiceKey(headerKey);
    const blockedIds = await this.moderationService.getBilateralBlockedIds(personId);
    return { blockedIds };
  }
}
