import {
  Controller,
  Get,
  Query,
  NotFoundException,
  BadRequestException,
  Post,
  Param,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  UseGuards,
  UnprocessableEntityException,
} from '@nestjs/common';
import { RbacService } from '../application/rbac.service.js';
import { FeatureFlagService } from '../application/feature-flag.service.js';
import { ImpersonationService } from '../application/impersonation.service.js';
import { MembershipProps } from '../domain/membership.js';
import { Role } from '@onebridge/shared';
import { ServiceKeyGuard } from './guards/service-key.guard.js';

@Controller('internal')
@UseGuards(ServiceKeyGuard)
export class NestInternalController {
  constructor(
    private readonly rbacService: RbacService,
    private readonly impersonation: ImpersonationService,
    private readonly featureFlags: FeatureFlagService
  ) {}

  /** Features on for any company this person belongs to, for requests that name no company. */
  @Get('flags/person')
  async personFeatures(@Query('personId') personId?: string): Promise<{ enabled: string[] }> {
    const companies = personId ? await this.rbacService.getCompanyIds(personId) : [];
    const lists = await Promise.all([undefined, ...companies].map((id) => this.featureFlags.enabledFeatures(id)));
    return { enabled: [...new Set(lists.flat())] };
  }

  private idempotencyCache = new Map<
    string,
    { value: { requestBody: unknown; response: MembershipProps }; expiresAt: number }
  >();

  /**
   * Caller's role in a company, used by organization and cards to authorise
   * requests after verifying the access token themselves (D-SERVICE-AUTH).
   * Service-key protected; never reachable with a user token.
   */
  /** Is this support session still running? Every service asks before honouring its token. */
  @Get('support-sessions/:id')
  async supportSession(@Param('id') id: string): Promise<{ active: boolean }> {
    return { active: await this.impersonation.isActive(id) };
  }

  @Get('memberships/role')
  async getMembershipRole(
    @Query('personId') personId?: string,
    @Query('tenantId') tenantId?: string
  ): Promise<{ role: Role; scope?: MembershipProps['scope'] }> {
    if (!personId || !tenantId) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'personId and tenantId query parameters are required',
      });
    }
    const result = await this.rbacService.getMembershipRole(personId, tenantId);
    if (!result) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'No membership for this person in this company',
      });
    }
    return result;
  }

  /** Who owns or administers a company. Ids only. */
  @Get('orgs/:tenantId/admins')
  async listAdmins(@Param('tenantId') tenantId: string): Promise<{ personIds: string[] }> {
    return { personIds: await this.rbacService.listAdminPersonIds(tenantId) };
  }

  @Post('memberships')
  @HttpCode(HttpStatus.CREATED)
  async createMembership(
    @Body()
    body: {
      personId: string;
      orgId: string;
      role: Role;
      branchId?: string;
      departmentId?: string;
      teamId?: string;
      onlyIfAbsent?: boolean;
    },
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-correlation-id') correlationId = 'unknown'
  ): Promise<MembershipProps> {
    if (!body || !body.personId || !body.orgId || !body.role) {
      throw new UnprocessableEntityException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Unprocessable Entity',
        status: 422,
        detail: 'personId, orgId, and role are required fields',
        correlationId,
      });
    }

    if (idempotencyKey) {
      const now = Date.now();
      const cached = this.idempotencyCache.get(idempotencyKey);
      if (cached && cached.expiresAt > now) {
        if (JSON.stringify(cached.value.requestBody) !== JSON.stringify(body)) {
          throw new UnprocessableEntityException({
            type: 'https://tools.ietf.org/html/rfc7807',
            title: 'Unprocessable Entity',
            status: 422,
            detail: 'Mismatching body for idempotency key',
            correlationId,
          });
        }
        return cached.value.response;
      }
    }

    const membership = await this.rbacService.createMembership({
      personId: body.personId,
      orgId: body.orgId,
      role: body.role,
      branchId: body.branchId,
      departmentId: body.departmentId,
      teamId: body.teamId,
      onlyIfAbsent: body.onlyIfAbsent === true,
    });

    if (idempotencyKey) {
      this.idempotencyCache.set(idempotencyKey, {
        value: { requestBody: body, response: membership },
        expiresAt: Date.now() + 86400 * 1000,
      });
    }

    return membership;
  }

  /** F14: verified phone and email of a person, for the seat-claim contact check. */
  @Get('persons/:personId/contacts')
  async getPersonContacts(@Param('personId') personId: string): Promise<{ phone?: string; email?: string }> {
    const contacts = await this.rbacService.getPersonContacts(personId);
    if (!contacts) {
      throw new NotFoundException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Not Found',
        status: 404,
        detail: 'No person with this ID',
      });
    }
    return contacts;
  }

  /**
   * F16: Revoke all company access on offboard.
   * Service-key protected; terminates sessions and clears memberships.
   */
  @Post('memberships/revoke')
  @HttpCode(HttpStatus.OK)
  async revokeMembershipAccess(
    @Body() body: { personId: string; orgId: string },
    @Headers('x-correlation-id') correlationId = 'unknown'
  ): Promise<{ revoked: boolean; revokedSessionsCount: number }> {
    if (!body || !body.personId || !body.orgId) {
      throw new BadRequestException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Bad Request',
        status: 400,
        detail: 'personId and orgId are required fields',
        correlationId,
      });
    }

    return this.rbacService.revokeCompanyAccess(body.personId, body.orgId);
  }
}

