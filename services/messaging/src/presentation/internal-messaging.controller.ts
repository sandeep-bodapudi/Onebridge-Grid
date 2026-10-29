import { Controller, Get, Headers, Inject, Optional, Param, Query, UnauthorizedException } from '@nestjs/common';
import { MessagingService } from '../application/messaging.service.js';
import type { MessagingEnvConfig } from '../config/env.js';

@Controller('internal')
export class InternalMessagingController {
  constructor(
    private readonly messaging: MessagingService,
    @Optional() @Inject('MESSAGING_ENV_CONFIG') private readonly config?: MessagingEnvConfig
  ) {}

  private verifyServiceKey(key?: string): void {
    const expected = this.config?.internalServiceKey || process.env.INTERNAL_SERVICE_KEY;
    if (!key || (expected && key !== expected)) {
      throw new UnauthorizedException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unauthorized',
        status: 401,
        detail: 'Missing or invalid service credential (x-service-key required)',
      });
    }
  }

  @Get('presence')
  getPresence(
    @Query('actorType') actorType?: string,
    @Query('actorId') actorId?: string,
    @Headers('x-service-key') serviceKey?: string
  ) {
    this.verifyServiceKey(serviceKey);
    const online = actorType && actorId ? this.messaging.isActorOnline(actorType, actorId) : false;
    return { online };
  }

  @Get('conversations/:id/unread')
  async getUnread(
    @Param('id') conversationId: string,
    @Query('personId') personId?: string,
    @Headers('x-service-key') serviceKey?: string
  ) {
    this.verifyServiceKey(serviceKey);
    if (!personId) return { unread: false, unreadCount: 0 };
    return this.messaging.isConversationUnreadForPerson(conversationId, personId);
  }
}
