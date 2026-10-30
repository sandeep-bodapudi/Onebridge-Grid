import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Headers,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { NfcChipService } from '../application/nfc-chip.service.js';

@Controller('nfc/chips')
export class NfcChipController {
  constructor(private readonly chipService: NfcChipService) {}

  @Post(':uid/activate')
  async activateChip(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Param('uid') uid: string,
    @Body() body: { targetUrl: string }
  ) {
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    if (!body?.targetUrl) {
      throw new BadRequestException('targetUrl is required to activate an NFC chip');
    }
    try {
      return await this.chipService.activateChip(tenantId, uid, userId || 'admin', body.targetUrl);
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Post(':uid/disable')
  async disableChip(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Param('uid') uid: string,
    @Body() body: { reason?: string }
  ) {
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    try {
      return await this.chipService.disableChip(
        tenantId,
        uid,
        body?.reason || 'lost',
        userId || 'admin'
      );
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Post(':uid/reassign')
  async reassignChip(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-user-id') userId: string,
    @Param('uid') oldUid: string,
    @Body() body: { newUid: string; targetUrl: string }
  ) {
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    if (!body?.newUid || !body?.targetUrl) {
      throw new BadRequestException('newUid and targetUrl are required for chip reassignment');
    }
    try {
      return await this.chipService.reassignChip(tenantId, {
        oldUid,
        newUid: body.newUid,
        reassignedBy: userId || 'admin',
        targetUrl: body.targetUrl,
      });
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Get(':uid/status')
  async getChipStatus(
    @Headers('x-tenant-id') tenantId: string,
    @Param('uid') uid: string
  ) {
    if (tenantId) {
      try {
        return await this.chipService.getChipStatus(tenantId, uid);
      } catch {
        throw new NotFoundException(`Chip ${uid} not found`);
      }
    }
    // Public resolution without personal data
    return this.chipService.resolveChipDestination(uid);
  }
}
