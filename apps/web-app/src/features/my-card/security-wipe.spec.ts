import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryIDBAdapter } from './indexed-db.js';
import {
  executeSecurityWipe,
  checkStaleHeartbeat,
  recordLastOnline,
  LAST_ONLINE_KEY,
  MY_CARD_STORES,
} from './security-wipe.js';
import { urlBase64ToUint8Array, subscribeToWebPush } from './web-push-client.js';

class MockStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

describe('My Card PWA Security Wipe & Web Push (F24 Compliance)', () => {
  describe('Stale Heartbeat Checker', () => {
    it('returns false when no lastOnline timestamp is provided', () => {
      expect(checkStaleHeartbeat(null)).toBe(false);
      expect(checkStaleHeartbeat(undefined)).toBe(false);
      expect(checkStaleHeartbeat('invalid-date')).toBe(false);
    });

    it('returns false when elapsed offline time is under maxDays limit', () => {
      const now = Date.now();
      const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();
      expect(checkStaleHeartbeat(tenDaysAgo, 14, now)).toBe(false);
    });

    it('returns true when elapsed offline time exceeds statutory 14-day limit', () => {
      const now = Date.now();
      const fifteenDaysAgo = new Date(now - 15 * 24 * 60 * 60 * 1000).toISOString();
      expect(checkStaleHeartbeat(fifteenDaysAgo, 14, now)).toBe(true);
    });

    it('records current heartbeat timestamp to storage', () => {
      const storage = new MockStorage();
      recordLastOnline(storage);
      const val = storage.getItem(LAST_ONLINE_KEY);
      expect(val).toBeDefined();
      expect(new Date(val!).getTime()).toBeGreaterThan(0);
    });
  });

  describe('executeSecurityWipe', () => {
    let db: MemoryIDBAdapter;
    let storage: MockStorage;

    beforeEach(async () => {
      db = new MemoryIDBAdapter();
      storage = new MockStorage();

      // Seed dummy records across all 4 IndexedDB stores
      await db.set('card_cache', 'primary', { id: 'card-1', name: 'Rohan Sen' });
      await db.set('offline_leads', 'lead-1', { name: 'Lead 1' });
      await db.set('sync_queue', 'queue-1', { id: 'lead-1' });
      await db.set('key_store', 'aes-gcm-key', { keyData: 'dummy' });

      // Seed storage
      storage.setItem('onebridge_card_id', 'card-1');
      storage.setItem('onebridge_mycard_last_online', new Date().toISOString());
      storage.setItem('my_card_cached_name', 'Rohan Sen');
      storage.setItem('theme_preference', 'dark'); // should be preserved
    });

    it('purges all IndexedDB stores and relevant local cache keys', async () => {
      const result = await executeSecurityWipe({ db, storage });
      expect(result.success).toBe(true);
      expect(result.clearedStores).toEqual(expect.arrayContaining([...MY_CARD_STORES]));

      // Verify DB stores are empty
      for (const store of MY_CARD_STORES) {
        const count = await db.count(store);
        expect(count).toBe(0);
      }

      // Verify onebridge and my_card keys are wiped, but unrelated preferences remain
      expect(storage.getItem('onebridge_card_id')).toBeNull();
      expect(storage.getItem('onebridge_mycard_last_online')).toBeNull();
      expect(storage.getItem('my_card_cached_name')).toBeNull();
      expect(storage.getItem('theme_preference')).toBe('dark');
    });
  });

  describe('Web Push Client Helpers', () => {
    it('correctly decodes VAPID public key base64 to Uint8Array', () => {
      // standard base64url string
      const vapidKey = 'BA1j-sV_Q8x93Pz5G1mN7_vT8x9-abc';
      const arr = urlBase64ToUint8Array(vapidKey);
      expect(arr).toBeInstanceOf(Uint8Array);
      expect(arr.length).toBeGreaterThan(0);
    });

    it('returns unsupported gracefully in non-browser environment', async () => {
      const res = await subscribeToWebPush('mock-vapid-key');
      expect(res.success).toBe(false);
      expect(res.reason).toBe('unsupported');
    });
  });
});
