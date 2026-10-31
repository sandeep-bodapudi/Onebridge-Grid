import {
  Controller,
  Post,
  Body,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import {
  AnalyticsIngestionService,
  IngestAnalyticsEventInput,
} from '../application/analytics-ingestion.service.js';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
}

interface IngestBody {
  events: IngestAnalyticsEventInput[];
}

@Controller('analytics')
export class AnalyticsIngestionController {
  constructor(private readonly ingestionService: AnalyticsIngestionService) {}

  @Post('events')
  @HttpCode(HttpStatus.OK)
  async ingestEvents(@Body() body: IngestBody, @Req() req: RequestLike) {
    if (!body || !Array.isArray(body.events)) {
      throw new BadRequestException('Request body must contain an "events" array');
    }

    const forwardedFor = req.headers['x-forwarded-for'];
    const ip =
      (typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0].trim()
        : Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : req.ip || req.socket?.remoteAddress) || '127.0.0.1';

    const userAgent = (req.headers['user-agent'] as string) || '';
    const fallbackTenantId = req.headers['x-tenant-id'] as string | undefined;

    return await this.ingestionService.ingestBatch(
      body.events,
      ip,
      userAgent,
      fallbackTenantId
    );
  }
}
