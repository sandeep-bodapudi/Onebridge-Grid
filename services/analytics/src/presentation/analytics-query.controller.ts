import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AnalyticsQueryService,
  AnalyticsPeriod,
  CallerContext,
} from '../application/analytics-query.service.js';
import { TenantAuthGuard } from './guards/tenant-auth.guard.js';

interface AuthenticatedRequest {
  user?: CallerContext;
}

@Controller('analytics')
@UseGuards(TenantAuthGuard)
export class AnalyticsQueryController {
  constructor(private readonly queryService: AnalyticsQueryService) {}

  private extractCaller(req: AuthenticatedRequest): CallerContext {
    if (!req.user || !req.user.tenantId) {
      throw new UnauthorizedException('Authentication required');
    }
    return req.user;
  }

  @Get('summary')
  async getSummary(
    @Req() req: AuthenticatedRequest,
    @Query('cardId') cardId?: string,
    @Query('branchId') branchId?: string,
    @Query('period') period: AnalyticsPeriod = '7d'
  ) {
    const caller = this.extractCaller(req);
    return await this.queryService.getSummary(caller, period, cardId, branchId);
  }

  @Get('timeseries')
  async getTimeseries(
    @Req() req: AuthenticatedRequest,
    @Query('cardId') cardId?: string,
    @Query('branchId') branchId?: string,
    @Query('period') period: AnalyticsPeriod = '7d'
  ) {
    const caller = this.extractCaller(req);
    return await this.queryService.getTimeseries(caller, period, cardId, branchId);
  }

  @Get('leaderboard')
  async getLeaderboard(
    @Req() req: AuthenticatedRequest,
    @Query('branchId') branchId?: string,
    @Query('period') period: AnalyticsPeriod = '7d',
    @Query('limit') limitStr?: string
  ) {
    const caller = this.extractCaller(req);
    const limit = limitStr ? parseInt(limitStr, 10) : 10;
    return await this.queryService.getLeaderboard(caller, period, branchId, limit);
  }
}
