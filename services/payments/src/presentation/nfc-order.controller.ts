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
} from '@nestjs/common';
import { NFC_CATALOGUE } from '@onebridge/shared';
import { NfcOrderService, CreateNfcOrderInput } from '../application/nfc-order.service.js';

@Controller('nfc')
export class NfcOrderController {
  constructor(private readonly orderService: NfcOrderService) {}

  @Get('catalogue')
  getCatalogue() {
    return Object.values(NFC_CATALOGUE);
  }

  @Post('orders')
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
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  @Get('orders')
  async listOrders(@Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    return this.orderService.listOrders(tenantId);
  }

  @Get('orders/:id')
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

  @Post('orders/:id/approve-proof')
  async approveOrderProofs(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.orderService.approveOrderProofs(tenantId, id);
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  @Post('orders/:id/checkout')
  async checkoutOrder(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    try {
      return await this.orderService.checkoutOrder(tenantId, id);
    } catch (err: any) {
      if (err.message.includes('cannot be paid before proof approval')) {
        throw new UnprocessableEntityException(err.message);
      }
      throw new BadRequestException(err.message);
    }
  }
}
