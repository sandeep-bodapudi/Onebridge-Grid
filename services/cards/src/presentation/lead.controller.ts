import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  HttpCode,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Role } from '@onebridge/shared';
import { LeadSyncService, BatchSyncLeadItemInput } from '../application/lead-sync.service.js';
import { LeadManagementService, LeadPatch } from '../application/lead-management.service.js';
import { ProblemError } from '../application/cards.service.js';
import { TenantAuthGuard } from './guards/tenant-auth.guard.js';

interface RequestLike {
  user?: {
    tenantId?: string;
    personId?: string;
    role?: Role;
  };
}

function problem(status: number, title: string, detail: string) {
  return { type: 'https://tools.ietf.org/html/rfc7807', title, status, detail };
}

function toHttp(err: unknown): never {
  if (err instanceof ProblemError) {
    if (err.status === 400) throw new BadRequestException(problem(400, err.title, err.message));
    if (err.status === 403) throw new ForbiddenException(problem(403, err.title, err.message));
    if (err.status === 404) throw new NotFoundException(problem(404, err.title, err.message));
  }
  throw err;
}

@Controller()
@UseGuards(TenantAuthGuard)
export class LeadController {
  constructor(
    private readonly leadSyncService: LeadSyncService,
    private readonly leads: LeadManagementService
  ) {}

  private who(req: RequestLike) {
    const tenantId = req.user?.tenantId;
    if (!tenantId) throw new UnauthorizedException('Tenant authentication required');
    return { tenantId, caller: { personId: req.user?.personId ?? '', role: (req.user?.role ?? 'viewer') as Role } };
  }

  @Post(['leads\\:sync', 'leads/sync'])
  async syncLeads(@Body() body: { items: BatchSyncLeadItemInput[] }, @Req() req: RequestLike) {
    const { tenantId } = this.who(req);
    if (!body || !Array.isArray(body.items)) {
      throw new BadRequestException('Request body must contain an "items" array');
    }
    return await this.leadSyncService.syncBatch(tenantId, body.items);
  }

  @Get('leads')
  async list(
    @Query() query: { status?: string; due?: string; owner?: string; limit?: string; cursor?: string },
    @Req() req: RequestLike
  ) {
    const { tenantId, caller } = this.who(req);
    try {
      return await this.leads.list(tenantId, caller, { ...query, limit: query.limit ? Number(query.limit) : undefined });
    } catch (err) {
      toHttp(err);
    }
  }

  @Patch('leads/:id')
  async update(@Param('id') id: string, @Body() body: LeadPatch, @Req() req: RequestLike) {
    const { tenantId, caller } = this.who(req);
    try {
      return await this.leads.update(tenantId, id, body ?? {}, caller);
    } catch (err) {
      toHttp(err);
    }
  }

  @Get('leads/:id/notes')
  async listNotes(@Param('id') id: string, @Req() req: RequestLike) {
    const { tenantId, caller } = this.who(req);
    try {
      return { items: await this.leads.listNotes(tenantId, id, caller) };
    } catch (err) {
      toHttp(err);
    }
  }

  @Post('leads/:id/notes')
  @HttpCode(201)
  async addNote(@Param('id') id: string, @Body() body: { text?: string }, @Req() req: RequestLike) {
    const { tenantId, caller } = this.who(req);
    try {
      return await this.leads.addNote(tenantId, id, body?.text, caller);
    } catch (err) {
      toHttp(err);
    }
  }
}
