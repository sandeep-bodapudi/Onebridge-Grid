import { TenantScopedRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { EncryptedLeadPayload } from '@onebridge/shared';

export interface LeadNoteProps {
  id: string;
  tenantId: string;
  leadId: string;
  authorPersonId: string;
  /** The note text, encrypted at rest because it can hold personal details. */
  encryptedText: EncryptedLeadPayload;
  createdAt: Date;
}

interface LeadNoteDoc extends LeadNoteProps {
  [key: string]: unknown;
}

export class MongoLeadNoteRepository extends TenantScopedRepository<LeadNoteDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'lead_notes');
  }

  async ensureIndexes(): Promise<void> {
    try {
      await this.collection.createIndex({ tenantId: 1, leadId: 1, createdAt: -1 }, { name: 'idx_lead_notes_lead' });
    } catch {
      // Index already exists
    }
  }

  async add(note: LeadNoteProps): Promise<void> {
    await this.insertOne({ ...note, tenantId: this.getActiveTenantId() } as unknown as Parameters<typeof this.insertOne>[0]);
  }

  async listForLead(leadId: string): Promise<LeadNoteProps[]> {
    const docs = await this.find({ leadId } as unknown as Parameters<typeof this.find>[0]);
    return (docs as unknown as LeadNoteProps[]).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
