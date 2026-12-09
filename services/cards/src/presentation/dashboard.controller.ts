import {
  Controller,
  Get,
  Headers,
  Req,
  ForbiddenException,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@onebridge/shared';
import { DashboardService } from '../application/dashboard.service.js';
import { TenantAuthGuard } from './guards/tenant-auth.guard.js';

interface RequestLike {
  user?: { personId?: string; role?: Role; tenantId?: string };
}

function problem(status: number, title: string, detail: string) {
  return { type: 'https://tools.ietf.org/html/rfc7807', title, status, detail };
}

/** Read-only dashboard queries (card summaries, overview numbers, prototype leads list). */
@Controller()
@UseGuards(TenantAuthGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  private tenantOf(req?: RequestLike, headerTenantId?: string): string {
    const tenantId = headerTenantId || req?.user?.tenantId;
    if (!tenantId) throw new ForbiddenException(problem(403, 'Forbidden', 'Missing tenant context'));
    return tenantId;
  }

  @Get('cards')
  async listCards(@Headers('x-tenant-id') headerTenantId?: string, @Req() req?: RequestLike) {
    return { items: await this.dashboard.listCardSummaries(this.tenantOf(req, headerTenantId)) };
  }

  @Get('stats/overview')
  async overview(@Headers('x-tenant-id') headerTenantId?: string, @Req() req?: RequestLike) {
    return this.dashboard.getOverviewStats(this.tenantOf(req, headerTenantId));
  }
}
