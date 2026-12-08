import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator, assertCompanyMember } from '@onebridge/shared';
import { RelationshipService, ProposeRelationshipInput, RelationshipConfirmInput, RelationshipPatch } from '../application/relationship.service.js';
import { EndorsementService, CreateEndorsementInput } from '../application/endorsement.service.js';

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

const header = (req: RequestLike, name: string) => {
  const v = req.headers[name] ?? req.headers[name.toLowerCase()];
  return (Array.isArray(v) ? v[0] : v) || undefined;
};

@Controller()
export class GraphController {
  constructor(
    private readonly relService: RelationshipService,
    private readonly endService: EndorsementService,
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

  // --- N06 Relationships ---

  @Post('orgs/:id/relationships')
  async proposeRelationship(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Body() body: ProposeRelationshipInput
  ) {
    const caller = await this.authenticate(req, orgId);
    const plan = (header(req, 'x-tenant-plan') as 'starter' | 'business' | 'enterprise') || 'starter';
    return this.relService.proposeRelationship(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      body,
      plan
    );
  }

  @Post('orgs/:id/relationships/:relId/confirm')
  async confirmRelationship(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Param('relId') relId: string,
    @Body() body?: RelationshipConfirmInput
  ) {
    const caller = await this.authenticate(req, orgId);
    return this.relService.confirmRelationship(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      relId,
      body
    );
  }

  @Post('orgs/:id/relationships/:relId/decline')
  @HttpCode(204)
  async declineRelationship(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Param('relId') relId: string
  ) {
    const caller = await this.authenticate(req, orgId);
    await this.relService.declineRelationship(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      relId
    );
  }

  @Delete('orgs/:id/relationships/:relId')
  @HttpCode(204)
  async endRelationship(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Param('relId') relId: string
  ) {
    const caller = await this.authenticate(req, orgId);
    await this.relService.endRelationship(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      relId
    );
  }

  @Patch('orgs/:id/relationships/:relId')
  async updateRelationship(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Param('relId') relId: string,
    @Body() body: RelationshipPatch
  ) {
    const caller = await this.authenticate(req, orgId);
    return this.relService.updateRelationship(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      relId,
      body
    );
  }

  @Get('orgs/:id/relationships/proposals')
  async listProposals(@Req() req: RequestLike, @Param('id') orgId: string) {
    await this.authenticate(req, orgId);
    return this.relService.listProposals(orgId);
  }

  @Get('companies/:slug/relationships')
  async getPublicRelationships(@Param('slug') slug: string) {
    return this.relService.listConfirmed(slug);
  }

  @Get('orgs/:id/relationships/:relId/badge')
  async getRelationshipBadge(@Param('relId') relId: string) {
    return this.relService.getRelationshipBadge(relId);
  }

  // --- N06 Endorsements ---

  @Post('orgs/:id/endorsements')
  async createEndorsement(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Body() body: CreateEndorsementInput
  ) {
    const caller = await this.authenticate(req, orgId);
    return this.endService.createEndorsement(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      body
    );
  }

  @Post('orgs/:id/endorsements/:endId/approve')
  async approveEndorsement(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Param('endId') endId: string
  ) {
    const caller = await this.authenticate(req, orgId);
    return this.endService.approveEndorsement(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      endId
    );
  }

  @Patch('orgs/:id/endorsements/:endId')
  async hideEndorsement(
    @Req() req: RequestLike,
    @Param('id') orgId: string,
    @Param('endId') endId: string,
    @Body() body: { visibility: 'public' | 'hidden' }
  ) {
    const caller = await this.authenticate(req, orgId);
    return this.endService.hideEndorsement(
      { id: caller.personId, role: caller.role || 'employee' },
      orgId,
      endId,
      body.visibility
    );
  }

  @Get('companies/:id/endorsements')
  async listPublicEndorsements(@Param('id') companyId: string) {
    return this.endService.listPublicEndorsements(companyId);
  }
}
