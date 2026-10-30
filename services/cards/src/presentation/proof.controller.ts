import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Headers,
  Res,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ProofService, CreateProofInput } from '../application/proof.service.js';
import type { ResponseLike } from './short-link.controller.js';

@Controller('nfc/proofs')
export class ProofController {
  constructor(private readonly proofService: ProofService) {}

  @Post()
  async createProof(
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: CreateProofInput
  ) {
    const tenantId = tenantIdHeader || (body as { tenantId?: string }).tenantId;
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    return this.proofService.generateProof(tenantId, body);
  }

  @Get(':id')
  async getProof(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.proofService.getProofById(tenantId, id);
    } catch {
      throw new NotFoundException(`Proof ${id} not found`);
    }
  }

  @Post(':id/approve')
  async approveProof(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.proofService.approveProof(tenantId, id, userId || 'admin');
    } catch {
      throw new NotFoundException(`Proof ${id} not found`);
    }
  }

  @Get(':id/print.pdf')
  async getPrintPdf(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string,
    @Res() res: ResponseLike
  ) {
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
