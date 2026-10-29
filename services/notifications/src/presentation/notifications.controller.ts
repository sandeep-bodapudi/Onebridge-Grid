import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator } from '@onebridge/shared';
import { NotificationsService } from '../application/notifications.service.js';
import { NotificationStatus } from '../domain/notification.js';

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async auth(req: RequestLike): Promise<{ personId: string; tenantId: string }> {
    try {
      const caller = await this.authenticator.authenticate(req.headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }
      const tenantId =
        (Array.isArray(req.headers['x-tenant-id']) ? req.headers['x-tenant-id'][0] : req.headers['x-tenant-id']) ||
        caller.tenantId ||
        'global';
      return { personId: caller.personId, tenantId };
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

  @Get()
  async list(
    @Req() req: RequestLike,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    const { personId, tenantId } = await this.auth(req);
    const parsedLimit = limit ? Math.min(Math.max(1, parseInt(limit, 10)), 100) : 20;
    const parsedOffset = offset ? Math.max(0, parseInt(offset, 10)) : 0;
    const parsedStatus = ['all', 'unread', 'read'].includes(status || '')
      ? (status as NotificationStatus | 'all')
      : 'all';

    return this.notificationsService.list(tenantId, personId, {
      status: parsedStatus,
      limit: parsedLimit,
      offset: parsedOffset,
    });
  }

  @Get('unread-count')
  async unreadCount(@Req() req: RequestLike) {
    const { personId, tenantId } = await this.auth(req);
    const count = await this.notificationsService.getUnreadCount(tenantId, personId);
    return { count };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  async markRead(@Req() req: RequestLike, @Param('id') id: string) {
    const { personId, tenantId } = await this.auth(req);
    const notification = await this.notificationsService.markAsRead(tenantId, personId, id);
    if (!notification) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'Notification not found.',
      });
    }
    return notification;
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  async markAllRead(@Req() req: RequestLike) {
    const { personId, tenantId } = await this.auth(req);
    const updatedCount = await this.notificationsService.markAllAsRead(tenantId, personId);
    return { updatedCount };
  }
}
