import { getMyCardDB, IDBAdapter } from './indexed-db';

export interface SecurityWipeResult {
  success: boolean;
  clearedStores: string[];
  cachesCleared: boolean;
  serviceWorkerNotified: boolean;
}

export const MY_CARD_STORES = ['card_cache', 'offline_leads', 'sync_queue', 'key_store'] as const;
export const LAST_ONLINE_KEY = 'onebridge_mycard_last_online';

/**
 * Checks if the device has been offline longer than the allowed statutory retention limit (default 14 days).
 * Under DPDP and security compliance, offline cached lead and card credentials are purged after 14 days of no online check-in.
 */
export function checkStaleHeartbeat(
  lastOnlineIso: string | null | undefined,
  maxDays = 14,
  nowMs = Date.now()
): boolean {
  if (!lastOnlineIso) return false;

  const lastOnlineMs = new Date(lastOnlineIso).getTime();
  if (isNaN(lastOnlineMs)) return false;

  const diffMs = nowMs - lastOnlineMs;
  const elapsedDays = diffMs / (1000 * 60 * 60 * 24);

  return elapsedDays > maxDays;
}

/**
 * Records current timestamp as last active heartbeat.
 */
export function recordLastOnline(storage: Storage = typeof window !== 'undefined' ? window.localStorage : (null as any)): void {
  if (!storage) return;
  try {
    storage.setItem(LAST_ONLINE_KEY, new Date().toISOString());
  } catch {
    // Tolerant if storage quota exceeded or disabled
  }
}

/**
 * Performs statutory security data wipe across IndexedDB stores, browser CacheStorage,
 * Service Worker cache instances, and local storage items.
 *
 * Triggered on:
 * 1. Employee offboarding / seat revocation
 * 2. Explicit sign-out
 * 3. Subscription lapse
 * 4. Stale heartbeat (> 14 days off-grid)
 */
export async function executeSecurityWipe(options?: {
  db?: IDBAdapter;
  storage?: Storage;
}): Promise<SecurityWipeResult> {
  const db = options?.db || getMyCardDB();
  const storage = options?.storage || (typeof window !== 'undefined' ? window.localStorage : null);
  const clearedStores: string[] = [];
  let cachesCleared = false;
  let serviceWorkerNotified = false;

  // 1. Clear IndexedDB stores
  for (const store of MY_CARD_STORES) {
    try {
      await db.clear(store);
      clearedStores.push(store);
    } catch {
      // Continue clearing remaining stores
    }
  }

  // 2. Clear LocalStorage keys related to card and leads
  if (storage) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && (k.startsWith('onebridge_') || k.startsWith('my_card_'))) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        storage.removeItem(k);
      }
    } catch {
      // Ignore
    }
  }

  // 3. Clear CacheStorage
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('my-card-') || k.startsWith('onebridge-'))
          .map((k) => window.caches.delete(k))
      );
      cachesCleared = true;
    } catch {
      cachesCleared = false;
    }
  }

  // 4. Send SECURITY_WIPE to Service Worker controller
  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    navigator.serviceWorker.controller
  ) {
    try {
      navigator.serviceWorker.controller.postMessage({ type: 'SECURITY_WIPE' });
      serviceWorkerNotified = true;
    } catch {
      serviceWorkerNotified = false;
    }
  }

  return {
    success: clearedStores.length === MY_CARD_STORES.length,
    clearedStores,
    cachesCleared,
    serviceWorkerNotified,
  };
}
