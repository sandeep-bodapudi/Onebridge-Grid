import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Headers,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
  Query,
} from '@nestjs/common';
import { NFC_CATALOGUE } from '@onebridge/shared';
import { NfcOrderService, CreateNfcOrderInput } from '../application/nfc-order.service.js';

@Controller()
export class NfcOrderController {
  constructor(private readonly orderService: NfcOrderService) {}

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
    @Query('status') status?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string
  ) {
    const limit = limitStr ? parseInt(limitStr, 10) : 50;
    const offset = offsetStr ? parseInt(offsetStr, 10) : 0;
    return this.orderService.listOpsOrders(status, limit, offset);
  }

  @Get('ops/nfc-orders/:id')
  async getOpsOrder(@Param('id') id: string) {
    try {
      return await this.orderService.getOpsOrderById(id);
    } catch (err: unknown) {
      throw new NotFoundException((err as Error).message);
    }
  }

  @Post('ops/nfc-orders/:id/assign-vendor')
  async assignVendor(
    @Param('id') id: string,
    @Body() body: { vendorName: string; notes?: string }
  ) {
    if (!body?.vendorName) {
      throw new BadRequestException('Vendor name is required');
    }
    return this.orderService.assignVendor(id, body.vendorName, body.notes);
  }

  @Get('ops/nfc-orders/:id/encoding-batch')
  async exportEncodingBatch(@Param('id') id: string) {
    try {
      return await this.orderService.exportEncodingBatch(id);
    } catch (err: unknown) {
      throw new NotFoundException((err as Error).message);
    }
  }

  @Post('ops/nfc-orders/:id/qc')
  async recordQc(
    @Param('id') id: string,
    @Body()
    body: {
      checkedBy: string;
      visualInspection: boolean;
      nfcChipRead: boolean;
      qrScanTest: boolean;
      notes?: string;
    }
  ) {
    if (!body?.checkedBy) {
      throw new BadRequestException('CheckedBy inspector name is required');
    }
    return this.orderService.recordQualityCheck(id, body);
  }

  @Post('ops/nfc-orders/:id/dispatch')
  async dispatchOrder(
    @Param('id') id: string,
    @Body()
    body: {
      courier: string;
      trackingNumber: string;
      awbUrl?: string;
      dispatchedBy: string;
    }
  ) {
    if (!body?.courier || !body?.trackingNumber) {
      throw new BadRequestException('Courier and tracking number are required');
    }
    return this.orderService.dispatchOrder(id, body);
  }

  @Post('ops/nfc-orders/:id/delivered')
  async markDelivered(@Param('id') id: string) {
    return this.orderService.markDelivered(id);
  }
}
