import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryIDBAdapter } from './indexed-db';
import {
  getOrCreateCryptoKey,
  encryptLeadPayload,
  decryptLeadPayload,
} from './crypto-store';
import { OfflineSyncQueue, MAX_OFFLINE_LEADS } from './offline-sync-queue';

describe('WebCrypto Encrypted Offline Lead Store & Sync Queue (F24 PWA)', () => {
  let db: MemoryIDBAdapter;
  let queue: OfflineSyncQueue;

  beforeEach(() => {
    db = new MemoryIDBAdapter();
    queue = new OfflineSyncQueue(db);
  });

  describe('Non-Extractable WebCrypto AES-GCM Encryption', () => {
    it('generates a non-extractable key and encrypts/decrypts lead payload', async () => {
      const key = await getOrCreateCryptoKey(db);
      expect(key.extractable).toBe(false);
      expect(key.algorithm.name).toBe('AES-GCM');

      const originalLead = {
        name: 'Sunita Rao',
        phone: '+91 98765 00000',
        email: 'sunita@techcorp.in',
        company: 'TechCorp India',
        note: 'Interested in enterprise pack',
      };

      const encrypted = await encryptLeadPayload(key, originalLead);
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.iv).toBeDefined();
      // Ensure ciphertext does not contain plaintext data
      expect(encrypted.ciphertext).not.toContain('Sunita');
      expect(encrypted.ciphertext).not.toContain('98765');

      const decrypted = await decryptLeadPayload(key, encrypted);
      expect(decrypted).toEqual(originalLead);
    });
  });

  describe('Offline Queue & 50-Lead Capacity Limit', () => {
    it('adds offline leads and encrypts them in storage', async () => {
      const res = await queue.addOfflineLead({
        cardId: 'card-pwa-1',
        name: 'Deepak Joshi',
        phone: '+91 99887 76655',
        company: 'Joshi Motors',
      });

      expect(res.status).toBe('queued');
      expect(res.id).toBeDefined();

      const storedLeads = await queue.getRecentLeads();
      expect(storedLeads).toHaveLength(1);
      expect(storedLeads[0].status).toBe('pending');
      expect(storedLeads[0].leadData?.name).toBe('Deepak Joshi');
      expect(storedLeads[0].leadData?.phone).toBe('+91 99887 76655');
    });

    it('enforces maximum capacity of 50 offline leads', async () => {
      // Fill up to 50 leads
      for (let i = 0; i < MAX_OFFLINE_LEADS; i++) {
        await queue.addOfflineLead({
          cardId: 'card-pwa-1',
          name: `Visitor ${i}`,
          phone: `+91 90000 000${String(i).padStart(2, '0')}`,
        });
      }

      const count = await db.count('offline_leads');
      expect(count).toBe(MAX_OFFLINE_LEADS);

      // 51st lead must throw
      await expect(
        queue.addOfflineLead({
          cardId: 'card-pwa-1',
          name: 'Overflow Visitor',
          phone: '+91 99999 99999',
        })
      ).rejects.toThrow(`Offline lead storage limit of ${MAX_OFFLINE_LEADS} reached`);
    });

    it('flushes queued leads when network sync succeeds', async () => {
      const item1 = await queue.addOfflineLead({
        cardId: 'card-pwa-1',
        name: 'Asha Bhosle',
        phone: '+91 98111 22233',
      });

      const mockFetch: typeof fetch = async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse((init?.body as string) || '{}');
        expect(body.items).toHaveLength(1);
        expect(body.items[0].idempotencyKey).toBe(item1.id);
        return new Response(
          JSON.stringify({
            synced: 1,
            duplicates: 0,
            failed: 0,
            leadIds: [item1.id],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const syncResult = await queue.flushQueue(mockFetch);
      expect(syncResult).toEqual({ synced: 1, duplicates: 0, failed: 0 });

      // Queue is now empty
      const queuedRemaining = await db.getAll('sync_queue');
      expect(queuedRemaining).toHaveLength(0);

      // Lead status is marked synced
      const recent = await queue.getRecentLeads();
      expect(recent[0].status).toBe('synced');
    });

    it('applies exponential backoff on network failure', async () => {
      await queue.addOfflineLead({
        cardId: 'card-pwa-1',
        name: 'Vikram Seth',
        phone: '+91 98222 33344',
      });

      const failingFetch: typeof fetch = async () => {
        throw new Error('Network offline');
      };

      const syncResult = await queue.flushQueue(failingFetch);
      expect(syncResult.failed).toBe(1);

      // Item remains in queue with incremented retryCount and future nextRetryAt
      const queued = await db.getAll<{ retryCount: number; nextRetryAt: number }>('sync_queue');
      expect(queued).toHaveLength(1);
      expect(queued[0].retryCount).toBe(1);
      expect(queued[0].nextRetryAt).toBeGreaterThan(Date.now());
    });
  });
});
