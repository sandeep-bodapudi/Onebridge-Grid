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

@Controller('webhooks')
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Post('razorpay')
  @HttpCode(HttpStatus.OK)
  async handleRazorpayWebhook(
    @Headers('x-razorpay-signature') signature: string,
    @Body() body: any,
    @Req() req: any
  ) {
    if (!signature) {
      throw new BadRequestException('Missing x-razorpay-signature header');
    }

    // Support Buffer, raw string or JSON parsed body
    const rawBody =
      typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : Buffer.isBuffer((req as any).rawBody)
        ? (req as any).rawBody.toString('utf8')
        : typeof body === 'string'
        ? body
        : JSON.stringify(body);

    const eventId = body?.id;
    const result = await this.webhookService.handleWebhook(rawBody, signature, eventId);
    return { status: 'ok', result };
  }
}
