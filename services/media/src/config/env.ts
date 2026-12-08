import path from 'node:path';
import dotenv from 'dotenv';
import {
  resolveEncryptionKey,
  resolveInternalServiceKey,
  resolveSecret,
} from '@onebridge/shared';

dotenv.config();

export interface MediaEnv {
  port: number;
  mediaDir: string;
  internalServiceKey: string;
  encryptionKey: Buffer;
  jwtSecret: string;
  mongoUri: string;
  publicMediaBase: string;
}

export function loadEnv(overrides?: Partial<MediaEnv>): MediaEnv {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    port: overrides?.port ?? (process.env.MEDIA_PORT ? parseInt(process.env.MEDIA_PORT, 10) : 4012),
    mediaDir: overrides?.mediaDir ?? (process.env.MEDIA_DIR || path.resolve(process.cwd(), '.data/media')),
    internalServiceKey: overrides?.internalServiceKey ?? resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
    encryptionKey: overrides?.encryptionKey ?? Buffer.from(resolveEncryptionKey(process.env.ENCRYPTION_KEY, nodeEnv), 'hex'),
    jwtSecret: overrides?.jwtSecret ?? resolveSecret('JWT_SECRET', process.env.JWT_SECRET, 'dev-secret-key-at-least-32-chars-long!', nodeEnv),
    mongoUri: overrides?.mongoUri ?? (process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/onebridge'),
    publicMediaBase: overrides?.publicMediaBase ?? (process.env.PUBLIC_MEDIA_BASE || '/media'),
  };
}

/** The name scripts/prod-api.mjs calls on every service. */
export const loadAndValidateEnv = loadEnv;
