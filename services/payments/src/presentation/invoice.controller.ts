import {
  Controller,
  Get,
  Param,
  Headers,
  Res,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InvoiceService } from '../application/invoice.service.js';
import type { InvoiceDoc } from '../domain/invoice.js';

interface HttpResponseWriter {
  setHeader(name: string, value: string | number): void;
  end(chunk?: Buffer | Uint8Array | string): void;
}

@Controller('invoices')
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Get()
  async listInvoices(@Headers('x-tenant-id') tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('Missing X-Tenant-Id header');
    }
    const invoices = await this.invoiceService.listInvoices(tenantId);
    return invoices.map((inv) => this.mapToResponse(inv));
  }

  @Get(':id')
  async getInvoice(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string
  ) {
    if (!tenantId) {
      throw new BadRequestException('Missing X-Tenant-Id header');
    }
    const inv = await this.invoiceService.getInvoice(tenantId, id);
    if (!inv) {
      throw new NotFoundException(`Invoice ${id} not found`);
    }
    return this.mapToResponse(inv);
  }

  @Get(':id/pdf')
  async getInvoicePdf(
    @Headers('x-tenant-id') tenantId: string,
    @Param('id') id: string,
    @Res() res: HttpResponseWriter
  ) {
    if (!tenantId) {
      throw new BadRequestException('Missing X-Tenant-Id header');
    }
    try {
      const inv = await this.invoiceService.getInvoice(tenantId, id);
      if (!inv) {
        throw new NotFoundException(`Invoice ${id} not found`);
      }
      const pdfBuffer = await this.invoiceService.getInvoicePdf(tenantId, id);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${inv.invoiceNumber}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      res.end(pdfBuffer);
    } catch {
      throw new NotFoundException(`Invoice ${id} not found`);
    }
  }

  private mapToResponse(inv: InvoiceDoc) {
    return {
      id: inv.id,
      tenantId: inv.tenantId,
      invoiceNumber: inv.invoiceNumber,
      subscriptionId: inv.subscriptionId,
      status: inv.status,
      customerGstin: inv.customerGstin,
      customerName: inv.customerName,
      customerAddress: inv.customerAddress,
      taxType: inv.taxType,
      cgstRate: inv.cgstRate,
      cgstAmountPaise: inv.cgstAmountPaise,
      sgstRate: inv.sgstRate,
      sgstAmountPaise: inv.sgstAmountPaise,
      igstRate: inv.igstRate,
      igstAmountPaise: inv.igstAmountPaise,
      subtotalPaise: inv.subtotalPaise,
      totalTaxPaise: inv.totalTaxPaise,
      totalAmountPaise: inv.totalAmountPaise,
      items: inv.items,
      pdfUrl: inv.pdfUrl,
      financialYear: inv.financialYear,
      issuedAt: inv.issuedAt.toISOString(),
      paidAt: inv.paidAt?.toISOString(),
    };
  }
}
