import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  LeadSyncService,
  BatchSyncLeadItemInput,
} from '../application/lead-sync.service.js';
import { TenantAuthGuard } from './guards/tenant-auth.guard.js';

interface RequestLike {
  user?: {
    tenantId?: string;
    personId?: string;
  };
}

@Controller()
@UseGuards(TenantAuthGuard)
export class LeadController {
  constructor(private readonly leadSyncService: LeadSyncService) {}

  @Post(['leads\\:sync', 'leads/sync'])
  async syncLeads(
    @Body() body: { items: BatchSyncLeadItemInput[] },
    @Req() req: RequestLike
  ) {
    const tenantId = req.user?.tenantId;
    if (!tenantId) {
      throw new UnauthorizedException('Tenant authentication required');
    }

    if (!body || !Array.isArray(body.items)) {
      throw new BadRequestException('Request body must contain an "items" array');
    }

    return await this.leadSyncService.syncBatch(tenantId, body.items);
  }
}
