import { Body, Controller, Get, Headers, HttpCode, HttpException, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { RequestAuthenticator, requireStaff, requireMember, logStaffAction } from '@onebridge/shared';
import { ImpersonationService, ImpersonationError } from '../application/impersonation.service.js';

type HeaderBag = Record<string, string | undefined>;

async function problems<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err: unknown) {
    if (!(err instanceof ImpersonationError)) throw err;
    throw new HttpException(
      { type: 'https://tools.ietf.org/html/rfc7807', title: err.title, status: err.statusCode, detail: err.message },
      err.statusCode
    );
  }
}

@Controller()
export class ImpersonationController {
  constructor(
    private readonly impersonationService: ImpersonationService,
    @Inject(RequestAuthenticator) private readonly authenticator: RequestAuthenticator
  ) {}

  private staff(headers: HeaderBag): Promise<string> {
    return requireStaff(this.authenticator, headers, ['support']);
  }

  private companyAdmin(headers: HeaderBag) {
    return requireMember(this.authenticator, headers, headers['x-tenant-id'], ['owner', 'admin']);
  }

  // --- OneBridge staff ---

  @Get('ops/support-requests')
  async listAll(@Headers() headers: HeaderBag) {
    await this.staff(headers);
    return { items: await this.impersonationService.listRequests() };
  }

  @Post('ops/support-requests')
  async request(@Headers() headers: HeaderBag, @Body() body: { tenantId?: string; reason?: string }) {
    const staffId = await this.staff(headers);
    const request = await problems(() => this.impersonationService.requestAccess(staffId, body ?? {}));
    logStaffAction(staffId, 'support.request', { id: request.id, tenantId: request.tenantId });
    return request;
  }

  @Post('ops/impersonate')
  @HttpCode(HttpStatus.CREATED)
  async startSession(@Headers() headers: HeaderBag, @Body() body: { consentTicket?: string }) {
    const staffId = await this.staff(headers);
    const started = await problems(() => this.impersonationService.startSession(staffId, body ?? {}));
    logStaffAction(staffId, 'support.start', { id: started.session.id, tenantId: started.session.tenantId });
    return started;
  }

  @Post('ops/impersonate/:id/terminate')
  @HttpCode(HttpStatus.OK)
  async terminateSession(@Headers() headers: HeaderBag, @Param('id') id: string) {
    const staffId = await this.staff(headers);
    await problems(() => this.impersonationService.terminateSession(id, staffId));
    logStaffAction(staffId, 'support.end', { id });
    return { success: true, terminatedAt: new Date().toISOString() };
  }

  @Get('ops/impersonate/:id/validate')
  async validateSession(@Headers() headers: HeaderBag, @Param('id') id: string) {
    await this.staff(headers);
    return problems(() => this.impersonationService.validateSession(id));
  }

  // --- The company being asked ---

  @Get('support-requests')
  async listMine(@Headers() headers: HeaderBag) {
    const { tenantId } = await this.companyAdmin(headers);
    return { items: await this.impersonationService.listRequests(tenantId) };
  }

  @Post('support-requests/:id/approve')
  @HttpCode(HttpStatus.OK)
  async approve(@Headers() headers: HeaderBag, @Param('id') id: string) {
    const { tenantId, personId } = await this.companyAdmin(headers);
    await problems(() => this.impersonationService.approve(tenantId, id, personId));
    return { success: true };
  }

  @Post('support-requests/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  async withdraw(@Headers() headers: HeaderBag, @Param('id') id: string) {
    const { tenantId, personId } = await this.companyAdmin(headers);
    await problems(() => this.impersonationService.withdraw(tenantId, id, personId));
    return { success: true };
  }
}
