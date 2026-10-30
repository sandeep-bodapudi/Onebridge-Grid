import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { FeatureFlagService } from '../application/feature-flag.service.js';
import type { SetFeatureFlagInput } from '../domain/feature-flag.js';

@Controller()
export class FeatureFlagController {
  constructor(private readonly featureFlagService: FeatureFlagService) {}

  @Get('ops/flags')
  async listFlags() {
    return this.featureFlagService.listFlags();
  }

  @Put('ops/flags/:key')
  @HttpCode(HttpStatus.OK)
  async setFlag(
    @Param('key') key: string,
    @Body() body: Omit<SetFeatureFlagInput, 'key'> & { updatedBy?: string }
  ) {
    const updatedBy = body.updatedBy || 'ops_super_admin';
    return this.featureFlagService.setFlag(
      {
        key,
        description: body.description || '',
        enabled: body.enabled,
        allowedTenants: body.allowedTenants,
        rolloutPercentage: body.rolloutPercentage,
      },
      updatedBy
    );
  }

  @Get('flags/evaluate')
  async evaluate(
    @Query('key') key: string,
    @Query('tenantId') tenantId?: string
  ) {
    if (!key) {
      throw new HttpException(
        {
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Bad Request',
          status: 400,
          detail: 'Query parameter "key" is required',
        },
        HttpStatus.BAD_REQUEST
      );
    }
    const enabled = await this.featureFlagService.evaluate(key, tenantId);
    return { key, enabled, tenantId };
  }

  @Get('flags/:key')
  async getFlag(@Param('key') key: string) {
    const flag = await this.featureFlagService.getFlag(key);
    if (!flag) {
      throw new HttpException(
        {
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Not Found',
          status: 404,
          detail: `Feature flag "${key}" not found`,
        },
        HttpStatus.NOT_FOUND
      );
    }
    return flag;
  }
}
