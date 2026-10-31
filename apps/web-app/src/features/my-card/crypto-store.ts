export interface EncryptedData {
  ciphertext: string;
  iv: string;
}

export interface KeyStorage {
  get<T>(storeName: string, key: string): Promise<T | undefined>;
  set<T>(storeName: string, key: string, value: T): Promise<void>;
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(buffer as unknown as ArrayBuffer).toString('base64');
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const nodeBuf = Buffer.from(base64, 'base64');
    const arrayBuffer = nodeBuf.buffer.slice(
      nodeBuf.byteOffset,
      nodeBuf.byteOffset + nodeBuf.byteLength
    );
    return new Uint8Array(arrayBuffer);
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates or retrieves a non-extractable WebCrypto AES-GCM key.
 * Non-extractable (`extractable: false`) prevents raw key material
 * from being inspected or exported via script or devtools.
 */
export async function getOrCreateCryptoKey(storage?: KeyStorage): Promise<CryptoKey> {
  if (storage) {
    const existing = await storage.get<CryptoKey>('key_store', 'lead_encryption_key');
    if (existing) return existing;
  }

  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  if (storage) {
    await storage.set('key_store', 'lead_encryption_key', key);
  }

  return key;
}

export async function encryptLeadPayload(
  key: CryptoKey,
  data: Record<string, unknown>
): Promise<EncryptedData> {
  const jsonStr = JSON.stringify(data);
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(jsonStr);

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );

  return {
    ciphertext: bufferToBase64(ciphertextBuffer),
    iv: bufferToBase64(iv),
  };
}

export async function decryptLeadPayload<T = Record<string, unknown>>(
  key: CryptoKey,
  encrypted: EncryptedData
): Promise<T> {
  const iv = base64ToBuffer(encrypted.iv);
  const ciphertext = base64ToBuffer(encrypted.ciphertext);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    ciphertext as unknown as BufferSource
  );

  const decoder = new TextDecoder();
  const jsonStr = decoder.decode(decryptedBuffer);
  return JSON.parse(jsonStr) as T;
}
