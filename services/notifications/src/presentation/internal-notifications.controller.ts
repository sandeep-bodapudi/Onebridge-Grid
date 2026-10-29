import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ServiceKeyGuard } from './guards/service-key.guard.js';
import { NotificationsService } from '../application/notifications.service.js';
import { NotificationCategory, NotificationChannel } from '../domain/notification.js';

interface InternalNotifyBody {
  tenantId: string;
  recipientPersonId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  actionUrl?: string;
  channels?: NotificationChannel[];
  locale?: 'en' | 'hi';
}

@Controller('internal')
@UseGuards(ServiceKeyGuard)
export class InternalNotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('notify')
  @HttpCode(HttpStatus.CREATED)
  async notify(@Body() body: InternalNotifyBody) {
    if (!body || !body.tenantId || !body.recipientPersonId || !body.title || !body.body) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'tenantId, recipientPersonId, title, and body are required fields',
      });
    }

    return this.notificationsService.dispatch(body.tenantId, {
      recipientPersonId: body.recipientPersonId,
      category: body.category || 'system',
      title: body.title,
      body: body.body,
      data: body.data,
      actionUrl: body.actionUrl,
      channelsOverride: body.channels,
      locale: body.locale,
    });
  }
}
