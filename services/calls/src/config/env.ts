import dotenv from 'dotenv';
import {
  resolveInternalServiceKey,
  resolveServiceJwtSecret,
  resolveEncryptionKey,
} from '@onebridge/shared';

dotenv.config();

export interface CallsEnvConfig {
  nodeEnv: string;
  port: number;
  mongoUri: string;
  identityApiUrl: string;
  cardsApiUrl: string;
  messagingApiUrl: string;
  internalServiceKey: string;
  jwtSecret?: string;
  encryptionKey: string;
}

export function loadAndValidateEnv(): CallsEnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';

  return {
    nodeEnv,
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    port: parseInt(process.env.CALLS_PORT || '4013', 10),
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_dev',
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    cardsApiUrl: process.env.CARDS_API_URL || 'http://localhost:4003',
    messagingApiUrl: process.env.MESSAGING_API_URL || 'http://localhost:4007',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
    encryptionKey: resolveEncryptionKey(process.env.ENCRYPTION_KEY, nodeEnv),
  };
}
