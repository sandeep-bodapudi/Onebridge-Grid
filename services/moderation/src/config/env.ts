import dotenv from 'dotenv';
import {
  resolveInternalServiceKey,
  resolveServiceJwtSecret,
} from '@onebridge/shared';

dotenv.config();

export interface ModerationEnvConfig {
  nodeEnv: string;
  port: number;
  mongoUri: string;
  identityApiUrl: string;
  internalServiceKey: string;
  jwtSecret?: string;
}

export function loadAndValidateEnv(): ModerationEnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';

  return {
    nodeEnv,
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    port: parseInt(process.env.MODERATION_PORT || '4009', 10),
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_dev',
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
  };
}
