import { describe, it, expect, beforeEach } from 'vitest';
import {
  LocalKeyVaultProvider,
  InMemoryEventBus,
} from '@onebridge/shared';
import { LeadSyncService } from '../src/application/lead-sync.service.js';
import { FakeTelemetryDispatcher } from '../src/application/telemetry-dispatcher.js';
import { CardProps } from '../src/domain/card.js';
import { LeadProps } from '../src/domain/lead.js';

class MockCardRepository {
  public cards: CardProps[] = [];

  async findById(id: string): Promise<CardProps | null> {
    return this.cards.find((c) => c.id === id) || null;
  }
}

class MockLeadRepository {
  public leads: LeadProps[] = [];

  async findById(id: string): Promise<LeadProps | null> {
    return this.leads.find((l) => l.id === id) || null;
  }

  async findRecentByBlindIndex(
    cardId: string,
    phoneBlindIndex: string,
    sinceDate: Date
  ): Promise<LeadProps | null> {
    return (
      this.leads.find(
        (l) =>
          l.cardId === cardId &&
          l.phoneBlindIndex === phoneBlindIndex &&
          new Date(l.createdAt) >= sinceDate
      ) || null
    );
  }

  async save(lead: LeadProps): Promise<LeadProps> {
    const idx = this.leads.findIndex((l) => l.id === lead.id);
    if (idx >= 0) {
      this.leads[idx] = lead;
    } else {
      this.leads.push(lead);
    }
    return lead;
  }
}

describe('LeadSyncService (F24 Offline Lead Batch Sync)', () => {
  const tenantId = 'tenant-test-1';
  let cardRepo: MockCardRepository;
  let leadRepo: MockLeadRepository;
  let keyVault: LocalKeyVaultProvider;
  let eventBus: InMemoryEventBus;
  let telemetry: FakeTelemetryDispatcher;
  let service: LeadSyncService;

  beforeEach(() => {
    cardRepo = new MockCardRepository();
    leadRepo = new MockLeadRepository();
    keyVault = new LocalKeyVaultProvider('test-encryption-key-for-leads-at-least-64-hex-characters-1234567890');
    eventBus = new InMemoryEventBus();
    telemetry = new FakeTelemetryDispatcher();
    service = new LeadSyncService(
      cardRepo as unknown as Parameters<typeof LeadSyncService.prototype.constructor>[0],
      leadRepo as unknown as Parameters<typeof LeadSyncService.prototype.constructor>[1],
      keyVault,
      eventBus,
      telemetry
    );

    // Seed test card
    cardRepo.cards.push({
      id: 'card-1',
      tenantId,
      ownerId: 'seat-1',
      slug: 'acme/alice',
      templateId: 'minimal',
      language: 'en',
      status: 'published',
      verifiedBadge: true,
      sections: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      aggregateVersion: 1,
    });
  });

  it('successfully syncs valid offline leads and encrypts them at rest', async () => {
    const capturedAt = new Date().toISOString();
    const result = await service.syncBatch(tenantId, [
      {
        idempotencyKey: 'offline-lead-uuid-1',
        cardId: 'card-1',
        name: 'Rohan Sharma',
        phone: '+91 98765 43210',
        email: 'rohan@example.com',
        company: 'Sharma Traders',
        note: 'Met at Bangalore expo',
        capturedAt,
      },
    ]);

    expect(result.synced).toBe(1);
    expect(result.duplicates).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.leadIds).toEqual(['offline-lead-uuid-1']);

    // Check stored lead in repo
    const saved = leadRepo.leads[0];
    expect(saved).toBeDefined();
    expect(saved.id).toBe('offline-lead-uuid-1');
    expect(saved.tenantId).toBe(tenantId);
    expect(saved.cardId).toBe('card-1');
    expect(saved.phoneBlindIndex).toBeDefined();
    expect(saved.encryptedPayload).toBeDefined();
    // Verify ciphertext does not leak plaintext phone
    expect(saved.encryptedPayload.ciphertext).not.toContain('9876543210');

    // Telemetry dispatched
    expect(telemetry.dispatched).toHaveLength(1);
    expect(telemetry.dispatched[0].eventType).toBe('shareback_submitted');
    expect(telemetry.dispatched[0].sourceTag).toBe('pwa_offline');
  });

  it('idempotently handles already synced leads by idempotencyKey', async () => {
    const capturedAt = new Date().toISOString();
    const item = {
      idempotencyKey: 'offline-lead-uuid-dup',
      cardId: 'card-1',
      name: 'Priya Patel',
      phone: '+91 91234 56789',
      capturedAt,
    };

    // First sync
    const res1 = await service.syncBatch(tenantId, [item]);
    expect(res1.synced).toBe(1);

    // Second sync of same item
    const res2 = await service.syncBatch(tenantId, [item]);
    expect(res2.synced).toBe(0);
    expect(res2.duplicates).toBe(1);
    expect(res2.leadIds).toEqual(['offline-lead-uuid-dup']);
  });

  it('detects duplicates within 24 hours by phone blind index', async () => {
    const capturedAt = new Date().toISOString();

    const res1 = await service.syncBatch(tenantId, [
      {
        idempotencyKey: 'lead-item-a',
        cardId: 'card-1',
        name: 'Amit Verma',
        phone: '+91 98888 77777',
        capturedAt,
      },
    ]);
    expect(res1.synced).toBe(1);

    // Second item has different idempotencyKey but same phone on same card
    const res2 = await service.syncBatch(tenantId, [
      {
        idempotencyKey: 'lead-item-b',
        cardId: 'card-1',
        name: 'Amit Verma',
        phone: '+91 98888 77777',
        capturedAt,
      },
    ]);
    expect(res2.synced).toBe(0);
    expect(res2.duplicates).toBe(1);
    expect(res2.leadIds).toEqual(['lead-item-a']);
  });

  it('increments failed count for invalid phone or non-existent card', async () => {
    const result = await service.syncBatch(tenantId, [
      {
        idempotencyKey: 'lead-invalid-phone',
        cardId: 'card-1',
        name: 'Bad Phone',
        phone: 'invalid-number',
        capturedAt: new Date().toISOString(),
      },
      {
        idempotencyKey: 'lead-bad-card',
        cardId: 'card-does-not-exist',
        name: 'Ghost Card',
        phone: '+91 99999 88888',
        capturedAt: new Date().toISOString(),
      },
    ]);

    expect(result.synced).toBe(0);
    expect(result.failed).toBe(2);
  });
});
