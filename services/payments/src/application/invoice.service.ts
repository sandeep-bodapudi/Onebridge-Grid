import { ulid } from 'ulid';
import { EventBus, TenantContext } from '@onebridge/shared';
import { MongoInvoiceRepository } from '../infrastructure/mongo-invoice.repository.js';
import { MongoInvoiceCounterRepository } from '../infrastructure/mongo-invoice-counter.repository.js';
import { calculateGstTax, generateInvoicePdfBuffer } from '../domain/gst-tax.js';
import {
  type InvoiceDoc,
  type InvoiceItem,
  type InvoiceStatus,
  getFinancialYear,
} from '../domain/invoice.js';

export interface CreateInvoiceParams {
  tenantId: string;
  subscriptionId?: string;
  customerName: string;
  customerAddress?: string;
  customerGstin?: string;
  customerEmail?: string;
  items: InvoiceItem[];
  status?: InvoiceStatus;
  isCreditNote?: boolean;
  creditedInvoiceId?: string;
}

export class InvoiceService {
  constructor(
    private readonly invoiceRepo: MongoInvoiceRepository,
    private readonly counterRepo: MongoInvoiceCounterRepository,
    private readonly eventBus: EventBus
  ) {}

  async createInvoice(params: CreateInvoiceParams): Promise<InvoiceDoc> {
    const now = new Date();
    const fyInfo = getFinancialYear(now);
    const prefix = params.isCreditNote ? 'CN' : 'OB';
    const invoiceNumber = await this.counterRepo.getNextInvoiceNumber(prefix, now);

    const subtotalPaise = params.items.reduce((sum, item) => sum + item.amountPaise, 0);

    const taxResult = calculateGstTax({
      subtotalPaise,
      buyerGstin: params.customerGstin,
    });

    const invoiceId = `inv_${ulid()}`;
    const invoiceDoc: InvoiceDoc = {
      id: invoiceId,
      tenantId: params.tenantId,
      invoiceNumber,
      subscriptionId: params.subscriptionId,
      status: params.status || 'paid',
      customerName: params.customerName,
      customerAddress: params.customerAddress,
      customerGstin: params.customerGstin,
      customerEmail: params.customerEmail,
      taxType: taxResult.taxType,
      cgstRate: taxResult.cgstRate,
      cgstAmountPaise: taxResult.cgstAmountPaise,
      sgstRate: taxResult.sgstRate,
      sgstAmountPaise: taxResult.sgstAmountPaise,
      igstRate: taxResult.igstRate,
      igstAmountPaise: taxResult.igstAmountPaise,
      subtotalPaise,
      totalTaxPaise: taxResult.totalTaxPaise,
      totalAmountPaise: taxResult.totalAmountPaise,
      items: params.items,
      financialYear: fyInfo.financialYear,
      pdfUrl: `/invoices/${invoiceId}/pdf`,
      issuedAt: now,
      paidAt: params.status === 'paid' ? now : undefined,
      creditedInvoiceId: params.creditedInvoiceId,
      createdAt: now,
      updatedAt: now,
    };

    await TenantContext.run(params.tenantId, () => this.invoiceRepo.save(invoiceDoc));

    await this.eventBus.publish({
      type: 'invoice.issued',
      tenantId: params.tenantId,
      invoiceId: invoiceDoc.id,
      invoiceNumber: invoiceDoc.invoiceNumber,
      amountPaise: invoiceDoc.totalAmountPaise,
      taxPaise: invoiceDoc.totalTaxPaise,
      pdfUrl: invoiceDoc.pdfUrl,
      occurredAt: now.toISOString(),
    });

    return invoiceDoc;
  }

  async getInvoice(tenantId: string, id: string): Promise<InvoiceDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const inv = await this.invoiceRepo.findById(id);
      if (!inv || inv.tenantId !== tenantId) {
        return null;
      }
      return inv;
    });
  }

  async listInvoices(tenantId: string): Promise<InvoiceDoc[]> {
    return this.invoiceRepo.listByTenant(tenantId);
  }

  async getInvoicePdf(tenantId: string, id: string): Promise<Buffer> {
    const inv = await this.getInvoice(tenantId, id);
    if (!inv) {
      throw new Error(`Invoice ${id} not found for tenant ${tenantId}`);
    }
    return generateInvoicePdfBuffer(inv);
  }
}
