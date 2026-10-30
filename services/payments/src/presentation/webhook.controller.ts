import {
  Controller,
  Post,
  Headers,
  Body,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { WebhookService } from '../application/webhook.service.js';

interface RequestLike {
  rawBody?: Buffer | string;
}

@Controller('webhooks')
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Post('razorpay')
  @HttpCode(HttpStatus.OK)
  async handleRazorpayWebhook(
    @Headers('x-razorpay-signature') signature: string,
    @Body() body: Record<string, unknown>,
    @Req() req: RequestLike
  ) {
    if (!signature) {
      throw new BadRequestException('Missing x-razorpay-signature header');
    }

    // Support Buffer, raw string or JSON parsed body
    const rawBody =
      typeof req.rawBody === 'string'
        ? req.rawBody
        : Buffer.isBuffer(req.rawBody)
        ? req.rawBody.toString('utf8')
        : typeof body === 'string'
        ? body
        : JSON.stringify(body);

    const eventId = typeof body?.id === 'string' ? body.id : undefined;
    const result = await this.webhookService.handleWebhook(rawBody, signature, eventId);
    return { status: 'ok', result };
  }
}
