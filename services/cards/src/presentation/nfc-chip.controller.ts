import { RequestAuthenticator, requireMember } from '@onebridge/shared';
import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Headers,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { REQUEST_AUTHENTICATOR } from './guards/tenant-auth.guard.js';
import { NfcChipService } from '../application/nfc-chip.service.js';

@Controller('nfc/chips')
export class NfcChipController {
  constructor(
    private readonly chipService: NfcChipService,
    @Inject(REQUEST_AUTHENTICATOR) private readonly authenticator: RequestAuthenticator
  ) {}

  private admin(headers: Record<string, string | undefined>, tenantId = headers['x-tenant-id']) {
    return requireMember(this.authenticator, headers, tenantId, ['owner', 'admin']);
  }

  @Post(':uid/activate')
  async activateChip(
    @Headers() headers: Record<string, string | undefined>,
    @Param('uid') uid: string,
    @Body() body: { targetUrl: string }
  ) {
    const { tenantId, personId } = await this.admin(headers);
    if (!body?.targetUrl) {
      throw new BadRequestException('targetUrl is required to activate an NFC chip');
    }
    try {
      return await this.chipService.activateChip(tenantId, uid, personId, body.targetUrl);
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Post(':uid/disable')
  async disableChip(
    @Headers() headers: Record<string, string | undefined>,
    @Param('uid') uid: string,
    @Body() body: { reason?: string }
  ) {
    const { tenantId, personId } = await this.admin(headers);
    try {
      return await this.chipService.disableChip(
        tenantId,
        uid,
        body?.reason || 'lost',
        personId
      );
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Post(':uid/reassign')
  async reassignChip(
    @Headers() headers: Record<string, string | undefined>,
    @Param('uid') oldUid: string,
    @Body() body: { newUid: string; targetUrl: string }
  ) {
    const { tenantId, personId } = await this.admin(headers);
    if (!body?.newUid || !body?.targetUrl) {
      throw new BadRequestException('newUid and targetUrl are required for chip reassignment');
    }
    try {
      return await this.chipService.reassignChip(tenantId, {
        oldUid,
        newUid: body.newUid,
        reassignedBy: personId,
        targetUrl: body.targetUrl,
      });
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Get(':uid/status')
  async getChipStatus(
    @Headers() headers: Record<string, string | undefined>,
    @Param('uid') uid: string
  ) {
    // With a company header this returns that company's chip record, so only its admins may send one.
    if (headers['x-tenant-id']) {
      const { tenantId } = await this.admin(headers);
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
