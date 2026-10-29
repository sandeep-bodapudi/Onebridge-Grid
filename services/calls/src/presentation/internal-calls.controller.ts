import {
  Controller,
  Get,
  Post,
  Param,
  Headers,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { CallsService } from '../application/calls.service.js';

export const CALLS_INTERNAL_KEY = 'CALLS_INTERNAL_KEY';

@Controller('internal/calls')
export class InternalCallsController {
  constructor(
    private readonly callsService: CallsService,
    @Inject(CALLS_INTERNAL_KEY) private readonly serviceKey: string
  ) {}

  private assertServiceKey(headerKey?: string) {
    if (!headerKey || headerKey !== this.serviceKey) {
      throw new UnauthorizedException('Invalid service key');
    }
  }

  @Get(':id/lead-info')
  async getLeadInfo(
    @Param('id') id: string,
    @Headers('x-service-key') headerKey?: string
  ) {
    this.assertServiceKey(headerKey);
    return this.callsService.getLeadInfo(id);
  }

  @Post('expire')
  async expireStale(@Headers('x-service-key') headerKey?: string) {
    this.assertServiceKey(headerKey);
    const count = await this.callsService.expireStaleRequests();
    return { expiredCount: count };
  }
}
