import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { InvoiceDoc } from '../domain/invoice.js';

type InvoiceFilter = NonNullable<Parameters<TenantScopedRepository<InvoiceDoc>['replaceOne']>[0]>;
type InvoiceInsertDoc = Parameters<TenantScopedRepository<InvoiceDoc>['insertOne']>[0];

export class MongoInvoiceRepository extends TenantScopedRepository<InvoiceDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'invoices');
  }

  async save(invoice: InvoiceDoc): Promise<InvoiceDoc> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant && invoice.tenantId) {
      return TenantContext.run(invoice.tenantId, () => this.save(invoice));
    }

    const filter = { id: invoice.id } as InvoiceFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      await this.replaceOne(filter, invoice);
    } else {
      await this.insertOne(invoice as InvoiceInsertDoc);
    }
    return invoice;
  }

  async findById(id: string): Promise<InvoiceDoc | null> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant) {
      return this.findByIdGlobal(id);
    }
    return this.findOne({ id } as InvoiceFilter);
  }

  async findByIdGlobal(id: string): Promise<InvoiceDoc | null> {
    return this.collection.findOne({ id } as unknown as Parameters<typeof this.collection.findOne>[0]);
  }

  async findByInvoiceNumber(invoiceNumber: string): Promise<InvoiceDoc | null> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant) {
      return this.collection.findOne({ invoiceNumber } as unknown as Parameters<typeof this.collection.findOne>[0]);
    }
    return this.findOne({ invoiceNumber } as InvoiceFilter);
  }

  async listByTenant(tenantId: string): Promise<InvoiceDoc[]> {
    return TenantContext.run(tenantId, () =>
      this.find({ tenantId } as InvoiceFilter, { sort: { issuedAt: -1 } })
    );
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ tenantId: 1, invoiceNumber: 1 });
    await this.createIndex({ invoiceNumber: 1 }, { unique: true });
  }
}
