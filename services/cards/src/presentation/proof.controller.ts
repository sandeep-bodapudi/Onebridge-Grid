import { RequestAuthenticator, requireMember } from '@onebridge/shared';
import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Headers,
  Inject,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { REQUEST_AUTHENTICATOR } from './guards/tenant-auth.guard.js';
import { ProofService, CreateProofInput } from '../application/proof.service.js';
import type { ResponseLike } from './short-link.controller.js';

@Controller('nfc/proofs')
export class ProofController {
  constructor(
    private readonly proofService: ProofService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private admin(headers: Record<string, string | undefined>, tenantId = headers['x-tenant-id']) {
    return requireMember(this.authenticator, headers, tenantId, ['owner', 'admin']);
  }

  @Post()
  async createProof(
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: CreateProofInput
  ) {
    const { tenantId } = await this.admin(headers, headers['x-tenant-id'] || (body as { tenantId?: string }).tenantId);
    return this.proofService.generateProof(tenantId, body);
  }

  @Get(':id')
  async getProof(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string
  ) {
    const { tenantId } = await this.admin(headers);
    try {
      return await this.proofService.getProofById(tenantId, id);
    } catch {
      throw new NotFoundException(`Proof ${id} not found`);
    }
  }

  @Post(':id/approve')
  async approveProof(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string
  ) {
    const { tenantId, personId } = await this.admin(headers);
    try {
      return await this.proofService.approveProof(tenantId, id, personId);
    } catch {
      throw new NotFoundException(`Proof ${id} not found`);
    }
  }

  @Get(':id/print.pdf')
  async getPrintPdf(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Res() res: ResponseLike
  ) {
    const { tenantId } = await this.admin(headers);
    try {
      const pdfBuffer = await this.proofService.getPrintPdf(tenantId, id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="proof-${id}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      res.end(pdfBuffer);
    } catch (err: unknown) {
      throw new NotFoundException((err as Error).message || `Proof ${id} not found`);
    }
  }
}
