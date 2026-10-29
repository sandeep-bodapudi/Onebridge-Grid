import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Req,
  Inject,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthenticationError, RequestAuthenticator } from '@onebridge/shared';
import { CallsService, CreateCallRequestInput } from '../application/calls.service.js';
import { CallRequestStatus } from '@onebridge/api-contracts';

export const REQUEST_AUTHENTICATOR = 'REQUEST_AUTHENTICATOR';

interface RequestLike {
  headers: Record<string, string | string[] | undefined>;
}

@Controller()
export class CallsController {
  constructor(
    private readonly callsService: CallsService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private async auth(req: RequestLike): Promise<{
    personId: string;
    tenantId?: string;
    role?: string;
  }> {
    try {
      const caller = await this.authenticator.authenticate(req.headers);
      if (!caller.personId || caller.personId === 'system') {
        throw new AuthenticationError('Sign in required');
      }
      const tenantId =
        (Array.isArray(req.headers['x-tenant-id'])
          ? req.headers['x-tenant-id'][0]
          : req.headers['x-tenant-id']) ||
        (Array.isArray(req.headers['x-act-as-company'])
          ? req.headers['x-act-as-company'][0]
          : req.headers['x-act-as-company']) ||
        caller.tenantId;

      return { personId: caller.personId, tenantId, role: caller.role };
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

  @Post('call-requests')
  @HttpCode(HttpStatus.CREATED)
  async create(@Req() req: RequestLike, @Body() body: CreateCallRequestInput) {
    const caller = await this.auth(req);
    return this.callsService.createCallRequest(caller.personId, body);
  }

  @Get('me/call-requests')
  async listMy(
    @Req() req: RequestLike,
    @Query('role') role: 'requester' | 'receiver',
    @Query('status') status?: CallRequestStatus,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    const caller = await this.auth(req);
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    return this.callsService.listMyCallRequests(
      caller.personId,
      role || 'requester',
      status,
      cursor,
      parsedLimit
    );
  }

  @Get('orgs/:orgId/call-requests')
  async listOrg(
    @Req() req: RequestLike,
    @Param('orgId') orgId: string,
    @Query('status') status?: CallRequestStatus,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    const caller = await this.auth(req);
    const parsedLimit = limit ? parseInt(limit, 10) : 20;
    return this.callsService.listOrgCallRequests(
      orgId,
      caller.personId,
      caller.role || 'viewer',
      status,
      cursor,
      parsedLimit
    );
  }

  @Get('call-requests/:id')
  async get(@Req() req: RequestLike, @Param('id') id: string) {
    const caller = await this.auth(req);
    return this.callsService.getCallRequest(caller.personId, id, caller.tenantId, caller.role);
  }

  @Post('call-requests/:id/accept')
  @HttpCode(HttpStatus.OK)
  async accept(
    @Req() req: RequestLike,
    @Param('id') id: string,
    @Body() body: { scheduledAt: string }
  ) {
    const caller = await this.auth(req);
    return this.callsService.acceptCallRequest(
      caller.personId,
      id,
      body.scheduledAt,
      caller.tenantId,
      caller.role
    );
  }

  @Post('call-requests/:id/propose')
  @HttpCode(HttpStatus.OK)
  async propose(
    @Req() req: RequestLike,
    @Param('id') id: string,
    @Body() body: { proposedAt: string; note?: string }
  ) {
    const caller = await this.auth(req);
    return this.callsService.proposeNewTime(
      caller.personId,
      id,
      body.proposedAt,
      body.note,
      caller.tenantId,
      caller.role
    );
  }

  @Post('call-requests/:id/respond-proposal')
  @HttpCode(HttpStatus.OK)
  async respondProposal(
    @Req() req: RequestLike,
    @Param('id') id: string,
    @Body() body: { accept: boolean }
  ) {
    const caller = await this.auth(req);
    return this.callsService.respondProposal(caller.personId, id, body.accept);
  }

  @Post('call-requests/:id/decline')
  @HttpCode(HttpStatus.OK)
  async decline(
    @Req() req: RequestLike,
    @Param('id') id: string,
    @Body() body: { reason: string }
  ) {
    const caller = await this.auth(req);
    return this.callsService.declineCallRequest(
      caller.personId,
      id,
      body.reason,
      caller.tenantId,
      caller.role
    );
  }

  @Post('call-requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancel(@Req() req: RequestLike, @Param('id') id: string) {
    const caller = await this.auth(req);
    return this.callsService.cancelCallRequest(caller.personId, id);
  }

  @Post('call-requests/:id/outcome')
  @HttpCode(HttpStatus.OK)
  async outcome(
    @Req() req: RequestLike,
    @Param('id') id: string,
    @Body() body: { outcome: 'completed' | 'missed' }
  ) {
    const caller = await this.auth(req);
    return this.callsService.recordOutcome(
      caller.personId,
      id,
      body.outcome,
      caller.tenantId,
      caller.role
    );
  }
}
