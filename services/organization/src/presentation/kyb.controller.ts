import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { KybService, KybError } from '../application/kyb.service.js';
import { MongoOrganizationRepository } from '../infrastructure/mongo-organization.repository.js';
import type { SubmitKybInput, DecideKybInput, KybStatus } from '../domain/kyb-verification.js';

@Controller()
export class KybController {
  constructor(
    private readonly kybService: KybService,
    private readonly orgRepo: MongoOrganizationRepository
  ) {}

  @Post('orgs/:tenantId/kyb')
  @HttpCode(HttpStatus.CREATED)
  async submitKyb(
    @Param('tenantId') tenantId: string,
    @Body() body: SubmitKybInput
  ) {
    try {
      return await this.kybService.submitKyb(tenantId, body);
    } catch (err: unknown) {
      if (err instanceof KybError) {
        throw new HttpException(
          {
            type: 'https://tools.ietf.org/html/rfc7807',
            title: err.title,
            status: err.statusCode,
            detail: err.message,
          },
          err.statusCode
        );
      }
      throw err;
    }
  }

  @Get('orgs/:tenantId/kyb')
  async getTenantKyb(@Param('tenantId') tenantId: string) {
    const kyb = await this.kybService.getTenantKyb(tenantId);
    if (!kyb) {
      throw new HttpException(
        {
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Not Found',
          status: 404,
          detail: `No KYB verification found for tenant "${tenantId}"`,
        },
        HttpStatus.NOT_FOUND
      );
    }
    return kyb;
  }

  @Get('ops/kyb')
  async listOpsQueue(
    @Query('status') status?: KybStatus,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string
  ) {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.kybService.listQueue(status, limit, offset);
  }

  @Get('ops/kyb/:id')
  async getOpsDetail(@Param('id') id: string) {
    const kyb = await this.kybService.getKybDetail(id);
    if (!kyb) {
      throw new HttpException(
        {
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Not Found',
          status: 404,
          detail: `KYB record "${id}" not found`,
        },
        HttpStatus.NOT_FOUND
      );
    }
    return kyb;
  }

  @Post('ops/kyb/:id/decide')
  @HttpCode(HttpStatus.OK)
  async decideOpsKyb(
    @Param('id') id: string,
    @Body() body: DecideKybInput
  ) {
    try {
      return await this.kybService.decideKyb(id, body);
    } catch (err: unknown) {
      if (err instanceof KybError) {
        throw new HttpException(
          {
            type: 'https://tools.ietf.org/html/rfc7807',
            title: err.title,
            status: err.statusCode,
            detail: err.message,
          },
          err.statusCode
        );
      }
      throw err;
    }
  }

  @Get('ops/tenants')
  async listOpsTenants() {
    const orgs = await this.orgRepo.listAllGlobal(100);
    return orgs.map((org) => ({
      id: org.id,
      businessId: org.businessId,
      name: org.name,
      slug: org.slug,
      status: (org as { status?: string }).status || 'active',
      plan: org.plan ? org.plan.charAt(0).toUpperCase() + org.plan.slice(1) : 'Starter',
      kybStatus: (org as { kybStatus?: string }).kybStatus || 'not_started',
      seatsCount: (org as { seatsCount?: number }).seatsCount || 1,
      cardsCount: (org as { cardsCount?: number }).cardsCount || 1,
      createdAt: (org as { createdAt?: string }).createdAt || new Date().toISOString(),
    }));
  }
}
