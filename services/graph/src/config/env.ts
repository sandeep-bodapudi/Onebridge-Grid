import dotenv from 'dotenv';
import { resolveServiceJwtSecret, resolveInternalServiceKey } from '@onebridge/shared';

dotenv.config();

export interface GraphEnvConfig {
  nodeEnv: string;
  port: number;
  appUrl: string;
  mongoUri: string;
  jwtSecret: string;
  identityApiUrl: string;
  organizationApiUrl: string;
  internalServiceKey: string;
}

export function loadAndValidateEnv(): GraphEnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    nodeEnv,
    port: parseInt(process.env.GRAPH_PORT || '4014', 10),
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_dev',
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    organizationApiUrl: process.env.ORGANIZATION_API_URL || 'http://localhost:4002',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
  };
}
