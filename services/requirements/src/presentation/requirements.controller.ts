import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator, assertCompanyMember } from '@onebridge/shared';
import {
  RequirementsService,
  CreateRequirementInput,
  SubmitQuoteInput,
} from '../application/requirements.service.js';

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

const header = (req: RequestLike, name: string) => {
  const v = req.headers[name] ?? req.headers[name.toLowerCase()];
  return (Array.isArray(v) ? v[0] : v) || undefined;
};

@Controller()
export class RequirementsController {
  constructor(
    private readonly reqService: RequirementsService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async authenticate(req: RequestLike, tenantId?: string) {
    const headers = { ...req.headers };
    delete headers['x-tenant-id'];
    if (tenantId) headers['x-tenant-id'] = tenantId;
    try {
      const caller = await this.authenticator.authenticate(headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }
      assertCompanyMember(caller);
      return caller;
    } catch (err) {
      if (err instanceof AuthenticationError) {
        throw new UnauthorizedException({
          type: 'https://tools.ietf.org/html/rfc7807',
          title: 'Unauthorized',
          status: 401,
          detail: 'Sign in to continue.',
        });
      }
      throw err;
    }
  }

  @Post('requirements')
  async createRequirement(@Req() req: RequestLike, @Body() body: CreateRequirementInput) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);

    if (company && caller.role !== 'owner' && caller.role !== 'admin') {
      throw new ForbiddenException({
        type: 'https://tools.ietf.org/html/rfc7807',
        title: 'Forbidden',
        status: 403,
        detail: 'Only Organization Owner or Admin can post requirements on behalf of the company.',
      });
    }

    const actor = company
      ? { type: 'company' as const, id: company, tenantId: company }
      : { type: 'member' as const, id: caller.personId, tenantId: caller.tenantId };

    return this.reqService.createRequirement(actor, body);
  }

  @Get('requirements/:id')
  async getRequirement(@Req() req: RequestLike, @Param('id') id: string) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);
    const effectiveTenant = company || caller.tenantId || caller.personId;

    try {
      return await this.reqService.getBuyerRequirementView(
        { type: company ? 'company' : 'member', id: company || caller.personId, tenantId: caller.tenantId },
        id
      );
    } catch {
      return await this.reqService.getSupplierRequirementView(effectiveTenant, id);
    }
  }

  @Post('requirements/:id/close')
  async closeRequirement(
    @Req() req: RequestLike,
    @Param('id') id: string,
    @Body() body: { reason: 'fulfilled' | 'cancelled' }
  ) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);

    const actor = company
      ? { type: 'company' as const, id: company, tenantId: company }
      : { type: 'member' as const, id: caller.personId, tenantId: caller.tenantId };

    return this.reqService.closeRequirement(actor, id, body.reason);
  }

  @Get('me/requirements')
  async listMyRequirements(@Req() req: RequestLike) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);

    const actor = company
      ? { type: 'company' as const, id: company, tenantId: company }
      : { type: 'member' as const, id: caller.personId, tenantId: caller.tenantId };

    return this.reqService.listByBuyer(actor);
  }

  @Get('orgs/:id/matched-requirements')
  async listMatchedRequirements(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limitStr?: string
  ) {
    await this.authenticate(req, orgId);
    const limit = limitStr ? parseInt(limitStr, 10) : 20;
    return this.reqService.listMatchedForSupplier(orgId, limit, cursor);
  }

  @Get('requirements/:id/responses')
  async listResponsesForBuyer(@Req() req: RequestLike, @Param('id') id: string) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);

    const actor = company
      ? { type: 'company' as const, id: company, tenantId: company }
      : { type: 'member' as const, id: caller.personId, tenantId: caller.tenantId };

    return this.reqService.listQuotesForBuyer(actor, id);
  }

  @Post('requirements/:id/responses')
  async submitQuote(
    @Req() req: RequestLike,
    @Param('id') reqId: string,
    @Body() body: SubmitQuoteInput
  ) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);
    const supplierTenantId = company || caller.tenantId;
    if (!supplierTenantId) {
      throw new ForbiddenException('A company context is required to submit a supplier quote response.');
    }

    const plan = (header(req, 'x-tenant-plan') as 'starter' | 'business' | 'enterprise') || 'starter';
    return this.reqService.submitQuote(supplierTenantId, reqId, body, {
      companyName: 'Supplier Company',
      isVerified: true,
      plan,
    });
  }

  @Post('requirements/:id/responses/:respId/shortlist')
  @HttpCode(200)
  async shortlistQuote(
    @Req() req: RequestLike,
    @Param('id') reqId: string,
    @Param('respId') respId: string
  ) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);

    const actor = company
      ? { type: 'company' as const, id: company, tenantId: company }
      : { type: 'member' as const, id: caller.personId, tenantId: caller.tenantId };

    await this.reqService.shortlistQuote(actor, reqId, respId);
    return { status: 'shortlisted' };
  }

  @Post('requirements/:id/responses/:respId/decline')
  @HttpCode(200)
  async declineQuote(
    @Req() req: RequestLike,
    @Param('id') reqId: string,
    @Param('respId') respId: string
  ) {
    const company = header(req, 'x-act-as-company');
    const caller = await this.authenticate(req, company);

    const actor = company
      ? { type: 'company' as const, id: company, tenantId: company }
      : { type: 'member' as const, id: caller.personId, tenantId: caller.tenantId };

    await this.reqService.declineQuote(actor, reqId, respId);
    return { status: 'declined' };
  }

  @Get('board/:city/:industry')
  async listPublicBoard(
    @Param('city') city: string,
    @Param('industry') industry: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limitStr?: string
  ) {
    const limit = limitStr ? parseInt(limitStr, 10) : 20;
    return this.reqService.listPublicBoard(city, industry, limit, cursor);
  }
}
