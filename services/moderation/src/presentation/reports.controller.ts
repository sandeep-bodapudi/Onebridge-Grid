import {
  Controller,
  Post,
  Body,
  Req,
  Inject,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { RequestAuthenticator } from '@onebridge/shared';
import type { CreateReport } from '@onebridge/api-contracts';
import { ModerationService } from '../application/moderation.service.js';

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
}

@Controller('reports')
export class ReportsController {
  constructor(
    private readonly moderationService: ModerationService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async submitReport(@Body() body: CreateReport, @Req() req: RequestLike): Promise<{ id: string; status: string; priority: string }> {
    let reporterPersonId: string | undefined;
    try {
      const caller = await this.authenticator.authenticate(req.headers);
      if (caller.personId && caller.personId !== 'system') {
        reporterPersonId = caller.personId;
      }
    } catch {
      // Anonymous reports are permitted
    }

    const reporterIp =
      (Array.isArray(req.headers['x-forwarded-for'])
        ? req.headers['x-forwarded-for'][0]
        : req.headers['x-forwarded-for']) || req.ip;

    return this.moderationService.submitReport(body, reporterPersonId, reporterIp);
  }
}
