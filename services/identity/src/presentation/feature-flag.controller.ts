import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { RequestAuthenticator, logStaffAction, requireStaff, requireSignedIn } from '@onebridge/shared';
import { FeatureFlagService } from '../application/feature-flag.service.js';
import type { SetFeatureFlagInput } from '../domain/feature-flag.js';

@Controller()
export class FeatureFlagController {
  constructor(
    private readonly featureFlagService: FeatureFlagService,
    @Inject(RequestAuthenticator) private readonly authenticator: RequestAuthenticator
  ) {}

  @Get('ops/flags')
  async listFlags(@Headers() headers: Record<string, string | undefined>) {
    await requireStaff(this.authenticator, headers, ['super_admin']);
    return this.featureFlagService.listFlags();
  }

  @Put('ops/flags/:key')
  @HttpCode(HttpStatus.OK)
  async setFlag(
    @Headers() headers: Record<string, string | undefined>,
    @Param('key') key: string,
    @Body() body: Omit<SetFeatureFlagInput, 'key'>
  ) {
    const staffId = await requireStaff(this.authenticator, headers, ['super_admin']);
    logStaffAction(staffId, 'flag.set', { id: key });
    return this.featureFlagService.setFlag(
      {
        key,
        description: body.description || '',
        enabled: body.enabled,
        allowedTenants: body.allowedTenants,
        rolloutPercentage: body.rolloutPercentage,
      },
      staffId
    );
  }

  /** Which launch features are on: for menus and pages, signed in or not. Names only. */
  @Get('flags/public')
  async publicFlags(@Query('tenantId') tenantId?: string) {
    return { enabled: await this.featureFlagService.enabledFeatures(tenantId ? String(tenantId) : undefined) };
  }

  @Get('flags/evaluate')
  async evaluate(
    @Headers() headers: Record<string, string | undefined>,
    @Query('key') key: string,
    @Query('tenantId') tenantId?: string
  ) {
    await requireSignedIn(this.authenticator, headers);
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
  async getFlag(@Headers() headers: Record<string, string | undefined>, @Param('key') key: string) {
    await requireSignedIn(this.authenticator, headers);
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
