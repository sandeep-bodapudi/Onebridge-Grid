import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { NfcChipDoc } from '../domain/nfc-chip.js';

export class MongoNfcChipRepository extends TenantScopedRepository<NfcChipDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'nfc_chips');
  }

  async create(chip: NfcChipDoc): Promise<NfcChipDoc> {
    await TenantContext.run(chip.tenantId, async () => {
      await this.insertOne(chip as unknown as Parameters<typeof this.insertOne>[0]);
    });
    return chip;
  }

  async findByUid(tenantId: string, uid: string): Promise<NfcChipDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ uid } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as NfcChipDoc) : null;
    });
  }

  async findByUidGlobal(uid: string): Promise<NfcChipDoc | null> {
    const doc = await this.collection.findOne({ uid } as unknown as Parameters<typeof this.collection.findOne>[0]);
    return doc ? (doc as unknown as NfcChipDoc) : null;
  }

  async findBySeatId(tenantId: string, seatId: string): Promise<NfcChipDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ seatId } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as NfcChipDoc) : null;
    });
  }

  async update(tenantId: string, uid: string, update: Partial<NfcChipDoc>): Promise<NfcChipDoc | null> {
    return TenantContext.run(tenantId, async () => {
      await this.updateOne(
        { uid } as unknown as Parameters<typeof this.updateOne>[0],
        { $set: { ...update, updatedAt: new Date().toISOString() } } as unknown as Parameters<typeof this.updateOne>[1]
      );
      return this.findByUid(tenantId, uid);
    });
  }
}
