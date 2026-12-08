import { RequestAuthenticator, requireMember } from '@onebridge/shared';
import {
  Controller,
  Get,
  Param,
  Headers,
  Inject,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceService } from '../application/invoice.service.js';
import type { InvoiceDoc } from '../domain/invoice.js';

interface HttpResponseWriter {
  setHeader(name: string, value: string | number): void;
  end(chunk?: Buffer | Uint8Array | string): void;
}

@Controller('invoices')
export class InvoiceController {
  constructor(
    private readonly invoiceService: InvoiceService,
    @Inject(RequestAuthenticator) private readonly authenticator: RequestAuthenticator
  ) {}

  /** Billing is for the company's owner or admin. Returns the company they were checked against. */
  private async company(headers: Record<string, string | undefined>): Promise<string> {
    return (await requireMember(this.authenticator, headers, headers['x-tenant-id'], ['owner', 'admin'])).tenantId;
  }

  @Get()
  async listInvoices(@Headers() headers: Record<string, string | undefined>) {
    const tenantId = await this.company(headers);
    const invoices = await this.invoiceService.listInvoices(tenantId);
    return invoices.map((inv) => this.mapToResponse(inv));
  }

  @Get(':id')
  async getInvoice(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string
  ) {
    const tenantId = await this.company(headers);
    const inv = await this.invoiceService.getInvoice(tenantId, id);
    if (!inv) {
      throw new NotFoundException(`Invoice ${id} not found`);
    }
    return this.mapToResponse(inv);
  }

  @Get(':id/pdf')
  async getInvoicePdf(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Res() res: HttpResponseWriter
  ) {
    const tenantId = await this.company(headers);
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
