import { IDBAdapter, getMyCardDB } from './indexed-db';
import {
  getOrCreateCryptoKey,
  encryptLeadPayload,
  decryptLeadPayload,
  EncryptedData,
} from './crypto-store';

export const MAX_OFFLINE_LEADS = 50;

export interface OfflineLeadRecord {
  id: string; // idempotencyKey
  cardId: string;
  encryptedPayload: EncryptedData;
  status: 'pending' | 'synced';
  capturedAt: string;
}

export interface QueuedLeadItem {
  idempotencyKey: string;
  cardId: string;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  note?: string;
  capturedAt: string;
  retryCount: number;
  nextRetryAt: number;
}

export interface AddOfflineLeadInput {
  cardId: string;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  note?: string;
  capturedAt?: string;
}

export interface SyncResult {
  synced: number;
  duplicates: number;
  failed: number;
}

export class OfflineSyncQueue {
  private isFlushing = false;

  constructor(
    private readonly db: IDBAdapter = getMyCardDB(),
    private readonly syncUrl: string = '/leads:sync',
    private readonly customFetch?: typeof fetch,
    private readonly autoFlush: boolean = false
  ) {
    if (
      this.autoFlush &&
      typeof window !== 'undefined' &&
      typeof window.addEventListener === 'function'
    ) {
      window.addEventListener('online', () => {
        this.flushQueue().catch(() => {});
      });
    }
  }

  async addOfflineLead(input: AddOfflineLeadInput): Promise<{ id: string; status: 'queued' }> {
    const currentCount = await this.db.count('offline_leads');
    if (currentCount >= MAX_OFFLINE_LEADS) {
      throw new Error(
        `Offline lead storage limit of ${MAX_OFFLINE_LEADS} reached. Reconnect to sync pending leads.`
      );
    }

    const idempotencyKey = crypto.randomUUID();
    const capturedAt = input.capturedAt || new Date().toISOString();

    const key = await getOrCreateCryptoKey(this.db);
    const encryptedPayload = await encryptLeadPayload(key, {
      name: input.name,
      phone: input.phone,
      email: input.email,
      company: input.company,
      note: input.note,
    });

    const record: OfflineLeadRecord = {
      id: idempotencyKey,
      cardId: input.cardId,
      encryptedPayload,
      status: 'pending',
      capturedAt,
    };
    await this.db.set('offline_leads', idempotencyKey, record);

    const queuedItem: QueuedLeadItem = {
      idempotencyKey,
      cardId: input.cardId,
      name: input.name,
      phone: input.phone,
      email: input.email,
      company: input.company,
      note: input.note,
      capturedAt,
      retryCount: 0,
      nextRetryAt: Date.now(),
    };
    await this.db.set('sync_queue', idempotencyKey, queuedItem);

    // Trigger flush if autoFlush is enabled and online
    if (this.autoFlush && typeof navigator !== 'undefined' && navigator.onLine) {
      this.flushQueue().catch(() => {});
    }

    return { id: idempotencyKey, status: 'queued' };
  }

  async flushQueue(
    fetchFn?: typeof fetch,
    force = false
  ): Promise<SyncResult> {
    const fn =
      fetchFn ||
      this.customFetch ||
      (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : undefined);

    if (this.isFlushing || !fn) {
      return { synced: 0, duplicates: 0, failed: 0 };
    }

    this.isFlushing = true;
    try {
      const allQueued = await this.db.getAll<QueuedLeadItem>('sync_queue');
      const now = Date.now();
      const eligibleItems = allQueued.filter(
        (i) => force || (i.nextRetryAt || 0) <= now
      );

      if (eligibleItems.length === 0) {
        return { synced: 0, duplicates: 0, failed: 0 };
      }

      const payload = {
        items: eligibleItems.map((item) => ({
          idempotencyKey: item.idempotencyKey,
          cardId: item.cardId,
          name: item.name,
          phone: item.phone,
          email: item.email,
          company: item.company,
          note: item.note,
          capturedAt: item.capturedAt,
        })),
      };

      try {
        const res = await fn(this.syncUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          throw new Error(`Sync request failed with status ${res.status}`);
        }

        const data = (await res.json()) as {
          synced: number;
          duplicates: number;
          failed: number;
          leadIds: string[];
        };

        const resolvedIds = new Set(data.leadIds || []);

        for (const item of eligibleItems) {
          if (resolvedIds.has(item.idempotencyKey)) {
            await this.db.delete('sync_queue', item.idempotencyKey);
            const leadRecord = await this.db.get<OfflineLeadRecord>(
              'offline_leads',
              item.idempotencyKey
            );
            if (leadRecord) {
              leadRecord.status = 'synced';
              await this.db.set('offline_leads', item.idempotencyKey, leadRecord);
            }
          }
        }

        return {
          synced: data.synced || 0,
          duplicates: data.duplicates || 0,
          failed: data.failed || 0,
        };
      } catch {
        // Backoff retry
        for (const item of eligibleItems) {
          item.retryCount = (item.retryCount || 0) + 1;
          const delayMs = Math.min(1000 * Math.pow(2, item.retryCount), 30000);
          item.nextRetryAt = Date.now() + delayMs;
          await this.db.set('sync_queue', item.idempotencyKey, item);
        }
        return { synced: 0, duplicates: 0, failed: eligibleItems.length };
      }
    } finally {
      this.isFlushing = false;
    }
  }

  async getPendingQueueCount(): Promise<number> {
    return this.db.count('sync_queue');
  }

  async getRecentLeads(limit?: number): Promise<
    Array<{
      id: string;
      cardId: string;
      status: 'pending' | 'synced';
      capturedAt: string;
      leadData?: { name?: string; phone?: string; company?: string; email?: string; note?: string };
    }>
  > {
    const records = await this.db.getAll<OfflineLeadRecord>('offline_leads');
    const key = await getOrCreateCryptoKey(this.db);

    const decryptedList = await Promise.all(
      records.map(async (r) => {
        try {
          const decrypted = await decryptLeadPayload(key, r.encryptedPayload);
          return {
            id: r.id,
            cardId: r.cardId,
            status: r.status,
            capturedAt: r.capturedAt,
            leadData: decrypted as { name?: string; phone?: string; company?: string; email?: string; note?: string },
          };
        } catch {
          return {
            id: r.id,
            cardId: r.cardId,
            status: r.status,
            capturedAt: r.capturedAt,
          };
        }
      })
    );

    decryptedList.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
    return typeof limit === 'number' ? decryptedList.slice(0, limit) : decryptedList;
  }
}
