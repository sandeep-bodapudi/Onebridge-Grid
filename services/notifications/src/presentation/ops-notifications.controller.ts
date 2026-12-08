import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthenticationError,
  PlatformRole,
  RequestAuthenticator,
  assertPlatformRole,
  logStaffAction,
} from '@onebridge/shared';
import { NotificationsService } from '../application/notifications.service.js';
import { DeliveryStatus } from '../domain/channels.js';
import { NotificationChannel } from '../domain/notification.js';
import { REQUEST_AUTHENTICATOR } from './notifications.controller.js';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

@Controller('ops/notifications')
export class OpsNotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async auth(req: RequestLike, requiredPlatformRoles?: PlatformRole[]): Promise<{ personId: string; tenantId: string }> {
    try {
      const caller = await this.authenticator.authenticate(req.headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }

      if (requiredPlatformRoles && requiredPlatformRoles.length > 0) {
        assertPlatformRole(caller.platformRoles, requiredPlatformRoles);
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

  @Get('delivery-logs')
  async listDeliveryLogs(
    @Req() req: RequestLike,
    @Query('status') status?: string,
    @Query('channel') channel?: string,
    @Query('tenantId') tenantIdFilter?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string
  ) {
    const { tenantId } = await this.auth(req, ['support']);
    const parsedLimit = limit ? Math.min(Math.max(1, parseInt(limit, 10)), 100) : 50;
    const parsedOffset = offset ? Math.max(0, parseInt(offset, 10)) : 0;
    const parsedStatus = ['sent', 'failed', 'suppressed_quiet_hours', 'retry_pending'].includes(status || '')
      ? (status as DeliveryStatus)
      : undefined;
    const parsedChannel = ['in_app', 'email', 'sms', 'whatsapp', 'push'].includes(channel || '')
      ? (channel as NotificationChannel)
      : undefined;

    const [logs, stats] = await Promise.all([
      this.notificationsService.listDeliveries(
        tenantId,
        { status: parsedStatus, channel: parsedChannel, tenantId: tenantIdFilter },
        { limit: parsedLimit, offset: parsedOffset }
      ),
      this.notificationsService.getDeliveryStats(tenantId, tenantIdFilter),
    ]);

    return {
      items: logs.items,
      total: logs.total,
      limit: parsedLimit,
      offset: parsedOffset,
      stats,
      offChannels: this.notificationsService.getOffChannels(),
    };
  }

  @Post('delivery-logs/retry')
  @HttpCode(HttpStatus.OK)
  async retryPendingLogs(@Req() req: RequestLike) {
    const { personId, tenantId } = await this.auth(req, ['support']);
    logStaffAction(personId, 'notifications.retry', { tenantId });
    const retriedCount = await this.notificationsService.retryPendingDeliveries(tenantId);
    return { retriedCount };
  }
}
