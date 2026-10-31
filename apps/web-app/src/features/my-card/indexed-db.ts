export interface IDBAdapter {
  get<T>(storeName: string, key: string): Promise<T | undefined>;
  set<T>(storeName: string, key: string, value: T): Promise<void>;
  delete(storeName: string, key: string): Promise<void>;
  getAll<T>(storeName: string): Promise<T[]>;
  clear(storeName: string): Promise<void>;
  count(storeName: string): Promise<number>;
}

export class MemoryIDBAdapter implements IDBAdapter {
  private readonly stores = new Map<string, Map<string, unknown>>();

  private getStore(name: string): Map<string, unknown> {
    if (!this.stores.has(name)) {
      this.stores.set(name, new Map());
    }
    return this.stores.get(name)!;
  }

  async get<T>(storeName: string, key: string): Promise<T | undefined> {
    const store = this.getStore(storeName);
    return store.get(key) as T | undefined;
  }

  async set<T>(storeName: string, key: string, value: T): Promise<void> {
    const store = this.getStore(storeName);
    store.set(key, value);
  }

  async delete(storeName: string, key: string): Promise<void> {
    const store = this.getStore(storeName);
    store.delete(key);
  }

  async getAll<T>(storeName: string): Promise<T[]> {
    const store = this.getStore(storeName);
    return Array.from(store.values()) as T[];
  }

  async clear(storeName: string): Promise<void> {
    const store = this.getStore(storeName);
    store.clear();
  }

  async count(storeName: string): Promise<number> {
    const store = this.getStore(storeName);
    return store.size;
  }
}

export class BrowserIDBAdapter implements IDBAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly dbName = 'OneBridgeMyCardDB', private readonly version = 1) {}

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB is not available in this environment'));
        return;
      }

      const request = window.indexedDB.open(this.dbName, this.version);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('card_cache')) {
          db.createObjectStore('card_cache');
        }
        if (!db.objectStoreNames.contains('offline_leads')) {
          db.createObjectStore('offline_leads');
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue');
        }
        if (!db.objectStoreNames.contains('key_store')) {
          db.createObjectStore('key_store');
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return this.dbPromise;
  }

  async get<T>(storeName: string, key: string): Promise<T | undefined> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  async set<T>(storeName: string, key: string, value: T): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async delete(storeName: string, key: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getAll<T>(storeName: string): Promise<T[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []) as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  async clear(storeName: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async count(storeName: string): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
}

let defaultAdapter: IDBAdapter | null = null;

export function getMyCardDB(): IDBAdapter {
  if (defaultAdapter) return defaultAdapter;

  if (typeof window !== 'undefined' && window.indexedDB) {
    defaultAdapter = new BrowserIDBAdapter();
  } else {
    defaultAdapter = new MemoryIDBAdapter();
  }
  return defaultAdapter;
}
