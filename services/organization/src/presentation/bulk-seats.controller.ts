import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Headers,
  Req,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@onebridge/shared';
import type {
  BulkSeatActionRequest,
  BulkSeatActionResult,
  CustomFieldDefinition,
} from '@onebridge/api-contracts';
import { SeatsService } from '../application/seats.service.js';
import { TenantAuthGuard } from './guards/tenant-auth.guard.js';

interface RequestLike {
  user?: {
    personId?: string;
    role?: Role;
    tenantId?: string;
    branchId?: string;
  };
  headers?: Record<string, string | string[] | undefined>;
}

@Controller()
@UseGuards(TenantAuthGuard)
export class BulkSeatsController {
  constructor(private readonly seatsService: SeatsService) {}

  private checkScope(
    paramTenantId: string,
    req?: RequestLike,
    headerTenantId?: string,
    headerRole?: string,
    requireAdminRole = false
  ): {
    actorPersonId: string;
    userRole?: Role | string;
    branchId?: string;
    correlationId: string;
  } {
    const effectiveTenantId =
      req?.user?.tenantId ||
      headerTenantId ||
      (typeof req?.headers?.['x-tenant-id'] === 'string' ? req.headers['x-tenant-id'] : undefined);

    if (effectiveTenantId && effectiveTenantId !== paramTenantId) {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Cross-Tenant Access Forbidden',
        status: 403,
        detail: 'Cannot perform operations across tenant boundaries',
      });
    }

    const rawRole = (req?.user?.role || headerRole || (req?.headers?.['x-user-role'] as string)) as
      | string
      | undefined;
    const normalizedRole = rawRole?.toLowerCase();

    if (requireAdminRole) {
      if (!normalizedRole || (normalizedRole !== 'owner' && normalizedRole !== 'admin')) {
        throw new ForbiddenException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Forbidden',
          status: 403,
          detail: 'Only Organization Owner or Admin can perform this action',
        });
      }
    }

    const actorPersonId =
      req?.user?.personId || (req?.headers?.['x-user-id'] as string) || 'system';
    const branchId =
      req?.user?.branchId || (req?.headers?.['x-user-branch-id'] as string) || undefined;
    const correlationId = (req?.headers?.['x-correlation-id'] as string) || 'unknown';

    return {
      actorPersonId,
      userRole: rawRole,
      branchId,
      correlationId,
    };
  }

  // =========================================================================
  // F15 Bulk Actions
  // =========================================================================
  @Post([
    'orgs/:tenantId/seats\\:bulk',
    'orgs/:tenantId/seats/bulk',
    'orgs/:tenantId/seats:bulk',
  ])
  @HttpCode(HttpStatus.OK)
  async executeBulkAction(
    @Param('tenantId') tenantId: string,
    @Body() body: BulkSeatActionRequest,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike
  ): Promise<BulkSeatActionResult> {
    const { actorPersonId, userRole, branchId } = this.checkScope(
      tenantId,
      req,
      headerTenantId,
      headerRole,
      false
    );

    return this.seatsService.executeBulkAction(
      tenantId,
      {
        personId: actorPersonId,
        role: userRole,
        branchId,
      },
      body
    );
  }

  // =========================================================================
  // F15 Custom Fields CRUD
  // =========================================================================
  @Get('orgs/:tenantId/custom-fields')
  async listCustomFields(
    @Param('tenantId') tenantId: string,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike
  ): Promise<CustomFieldDefinition[]> {
    this.checkScope(tenantId, req, headerTenantId, headerRole, false);
    const fields = await this.seatsService.listCustomFields(tenantId);
    return fields.map((f) => ({
      key: f.key,
      label: f.label,
      type: f.type,
      required: f.required,
      description: f.description,
    }));
  }

  @Post('orgs/:tenantId/custom-fields')
  @HttpCode(HttpStatus.CREATED)
  async createCustomField(
    @Param('tenantId') tenantId: string,
    @Body() body: CustomFieldDefinition,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike
  ): Promise<CustomFieldDefinition> {
    const { actorPersonId } = this.checkScope(
      tenantId,
      req,
      headerTenantId,
      headerRole,
      true
    );

    const created = await this.seatsService.createCustomField(
      tenantId,
      body,
      actorPersonId
    );

    return {
      key: created.key,
      label: created.label,
      type: created.type,
      required: created.required,
      description: created.description,
    };
  }

  @Delete('orgs/:tenantId/custom-fields/:key')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteCustomField(
    @Param('tenantId') tenantId: string,
    @Param('key') key: string,
    @Headers('x-tenant-id') headerTenantId?: string,
    @Headers('x-user-role') headerRole?: string,
    @Req() req?: RequestLike
  ): Promise<void> {
    const { actorPersonId } = this.checkScope(
      tenantId,
      req,
      headerTenantId,
      headerRole,
      true
    );

    await this.seatsService.deleteCustomField(tenantId, key, actorPersonId);
  }
}
