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
  Post,
  Query,
} from '@nestjs/common';
import { RequestAuthenticator, logStaffAction, requireStaff, requireMember } from '@onebridge/shared';
import { AuditLogService } from '../application/audit-log.service.js';
import { REQUEST_AUTHENTICATOR } from './guards/tenant-auth.guard.js';
import { KybService, KybError } from '../application/kyb.service.js';
import { MongoOrganizationRepository } from '../infrastructure/mongo-organization.repository.js';
import type { SubmitKybInput, DecideKybInput, KybStatus } from '../domain/kyb-verification.js';

@Controller()
export class KybController {
  constructor(
    private readonly kybService: KybService,
    private readonly orgRepo: MongoOrganizationRepository,
    private readonly auditLog: AuditLogService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private staff(headers: Record<string, string | undefined>): Promise<string> {
    return requireStaff(this.authenticator, headers, ['ops_reviewer']);
  }

  @Post('orgs/:tenantId/kyb')
  @HttpCode(HttpStatus.CREATED)
  async submitKyb(
    @Headers() headers: Record<string, string | undefined>,
    @Param('tenantId') tenantId: string,
    @Body() body: SubmitKybInput
  ) {
    await requireMember(this.authenticator, headers, tenantId, ['owner', 'admin']);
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
  async getTenantKyb(@Headers() headers: Record<string, string | undefined>, @Param('tenantId') tenantId: string) {
    await requireMember(this.authenticator, headers, tenantId, ['owner', 'admin']);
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
    @Headers() headers: Record<string, string | undefined>,
    @Query('status') status?: KybStatus,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string
  ) {
    await this.staff(headers);
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.kybService.listQueue(status, limit, offset);
  }

  @Get('ops/kyb/:id')
  async getOpsDetail(@Headers() headers: Record<string, string | undefined>, @Param('id') id: string) {
    await this.staff(headers);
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
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Body() body: Omit<DecideKybInput, 'decidedBy'>
  ) {
    const staffId = await this.staff(headers);
    try {
      const decided = await this.kybService.decideKyb(id, { ...body, decidedBy: staffId });
      await this.auditLog.recordAudit(decided.tenantId, {
        actorPersonId: staffId,
        action: `kyb.${decided.status}`,
        entityType: 'kyb',
        entityId: decided.id,
      });
      logStaffAction(staffId, `kyb.${decided.status}`, { id: decided.id, tenantId: decided.tenantId });
      return decided;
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
  async listOpsTenants(@Headers() headers: Record<string, string | undefined>) {
    await this.staff(headers);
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
