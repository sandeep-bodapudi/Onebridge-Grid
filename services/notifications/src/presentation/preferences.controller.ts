import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator } from '@onebridge/shared';
import { NotificationsService } from '../application/notifications.service.js';
import { NotificationPreferencesProps } from '../domain/notification.js';
import { REQUEST_AUTHENTICATOR } from './notifications.controller.js';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

@Controller('notification-preferences')
export class PreferencesController {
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
  async getPreferences(@Req() req: RequestLike) {
    const { personId, tenantId } = await this.auth(req);
    return this.notificationsService.getPreferences(tenantId, personId);
  }

  @Patch()
  async updatePreferences(
    @Req() req: RequestLike,
    @Body() body: Partial<NotificationPreferencesProps>
  ) {
    const { personId, tenantId } = await this.auth(req);
    return this.notificationsService.updatePreferences(tenantId, personId, body);
  }
}
