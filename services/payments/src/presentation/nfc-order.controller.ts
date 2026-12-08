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
  UnprocessableEntityException,
  Query,
} from '@nestjs/common';
import { NFC_CATALOGUE, RequestAuthenticator, logStaffAction, requireStaff } from '@onebridge/shared';
import { NfcOrderService, CreateNfcOrderInput } from '../application/nfc-order.service.js';

@Controller()
export class NfcOrderController {
  constructor(
    private readonly orderService: NfcOrderService,
    @Inject(RequestAuthenticator) private readonly authenticator: RequestAuthenticator
  ) {}

  /** Staff check for fulfilment; logs the change when `action` is given. */
  private async staff(headers: Record<string, string | undefined>, action?: string, orderId?: string): Promise<string> {
    const staffId = await requireStaff(this.authenticator, headers, ['fulfilment']);
    if (action) logStaffAction(staffId, action, { id: orderId });
    return staffId;
  }

  @Get('nfc/catalogue')
  getCatalogue() {
    return Object.values(NFC_CATALOGUE);
  }

  @Post('nfc/orders')
  async createOrder(
    @Headers('x-tenant-id') tenantIdHeader: string,
    @Body() body: CreateNfcOrderInput
  ) {
    const tenantId = tenantIdHeader || (body as { tenantId?: string }).tenantId;
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    try {
      return await this.orderService.createOrder(tenantId, body);
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Get('nfc/orders')
  async listOrders(@Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    return this.orderService.listOrders(tenantId);
  }

  @Get('nfc/orders/:id')
  async getOrder(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.orderService.getOrderById(tenantId, id);
    } catch {
      throw new NotFoundException(`Order ${id} not found`);
    }
  }

  @Post('nfc/orders/:id/approve-proof')
  async approveOrderProofs(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.orderService.approveOrderProofs(tenantId, id);
    } catch (err: unknown) {
      throw new BadRequestException((err as Error).message);
    }
  }

  @Post('nfc/orders/:id/checkout')
  async checkoutOrder(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.orderService.checkoutOrder(tenantId, id);
    } catch (err: unknown) {
      const msg = (err as Error).message || '';
      if (msg.includes('cannot be paid before proof approval')) {
        throw new UnprocessableEntityException(msg);
      }
      throw new BadRequestException(msg);
    }
  }

  // --- Ops Fulfilment Endpoints ---

  @Get('ops/nfc-orders')
  async listOpsOrders(
    @Headers() headers: Record<string, string | undefined>,
    @Query('status') status?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string
  ) {
    await this.staff(headers);
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.orderService.listOpsOrders(status, limit, offset);
  }

  @Get('ops/nfc-orders/:id')
  async getOpsOrder(@Headers() headers: Record<string, string | undefined>, @Param('id') id: string) {
    await this.staff(headers);
    try {
      return await this.orderService.getOpsOrderById(id);
    } catch (err: unknown) {
      throw new NotFoundException((err as Error).message);
    }
  }

  @Post('ops/nfc-orders/:id/assign-vendor')
  async assignVendor(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Body() body: { vendorName: string; notes?: string }
  ) {
    await this.staff(headers, 'nfc.assign-vendor', id);
    if (!body?.vendorName) {
      throw new BadRequestException('Vendor name is required');
    }
    return this.orderService.assignVendor(id, body.vendorName, body.notes);
  }

  @Get('ops/nfc-orders/:id/encoding-batch')
  async exportEncodingBatch(@Headers() headers: Record<string, string | undefined>, @Param('id') id: string) {
    await this.staff(headers, 'nfc.export-encoding', id);
    try {
      return await this.orderService.exportEncodingBatch(id);
    } catch (err: unknown) {
      throw new NotFoundException((err as Error).message);
    }
  }

  @Post('ops/nfc-orders/:id/qc')
  async recordQc(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Body()
    body: {
      visualInspection: boolean;
      nfcChipRead: boolean;
      qrScanTest: boolean;
      notes?: string;
    }
  ) {
    const staffId = await this.staff(headers, 'nfc.quality-check', id);
    return this.orderService.recordQualityCheck(id, { ...body, checkedBy: staffId });
  }

  @Post('ops/nfc-orders/:id/dispatch')
  async dispatchOrder(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Body()
    body: {
      courier: string;
      trackingNumber: string;
      awbUrl?: string;
    }
  ) {
    const staffId = await this.staff(headers, 'nfc.dispatch', id);
    if (!body?.courier || !body?.trackingNumber) {
      throw new BadRequestException('Courier and tracking number are required');
    }
    return this.orderService.dispatchOrder(id, { ...body, dispatchedBy: staffId });
  }

  @Post('ops/nfc-orders/:id/delivered')
  async markDelivered(@Headers() headers: Record<string, string | undefined>, @Param('id') id: string) {
    await this.staff(headers, 'nfc.delivered', id);
    return this.orderService.markDelivered(id);
  }
}
