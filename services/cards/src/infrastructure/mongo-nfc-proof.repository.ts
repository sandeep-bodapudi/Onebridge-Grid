import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { NfcProofDoc } from '../domain/nfc-proof.js';

export class MongoNfcProofRepository extends TenantScopedRepository<NfcProofDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'nfc_proofs');
  }

  async create(proof: NfcProofDoc): Promise<NfcProofDoc> {
    await TenantContext.run(proof.tenantId, async () => {
      await this.insertOne(proof as unknown as Parameters<typeof this.insertOne>[0]);
    });
    return proof;
  }

  async findById(tenantId: string, id: string): Promise<NfcProofDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ id } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as NfcProofDoc) : null;
    });
  }

  async findBySeatId(tenantId: string, seatId: string): Promise<NfcProofDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ seatId } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as NfcProofDoc) : null;
    });
  }

  async update(tenantId: string, id: string, update: Partial<NfcProofDoc>): Promise<NfcProofDoc | null> {
    return TenantContext.run(tenantId, async () => {
      await this.updateOne(
        { id } as unknown as Parameters<typeof this.updateOne>[0],
        { $set: { ...update, updatedAt: new Date().toISOString() } } as unknown as Parameters<typeof this.updateOne>[1]
      );
      const updated = await this.findOne({ id } as unknown as Parameters<typeof this.findOne>[0]);
      return updated ? (updated as unknown as NfcProofDoc) : null;
    });
  }
}
