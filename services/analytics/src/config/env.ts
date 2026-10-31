import dotenv from 'dotenv';
import { resolveInternalServiceKey, resolveServiceJwtSecret } from '@onebridge/shared';

dotenv.config();

export interface AnalyticsEnvConfig {
  nodeEnv: string;
  port: number;
  appUrl: string;
  mongoUri: string;
  identityApiUrl: string;
  internalServiceKey: string;
  jwtSecret?: string;
  analyticsSalt: string;
}

export function loadAndValidateEnv(): AnalyticsEnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';

  return {
    nodeEnv,
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    port: parseInt(process.env.ANALYTICS_PORT || '4011', 10),
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_dev',
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
    analyticsSalt: process.env.ANALYTICS_SALT || 'onebridge_analytics_salt_2026',
  };
}
