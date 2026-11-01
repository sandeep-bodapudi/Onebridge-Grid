import dotenv from 'dotenv';
import { resolveServiceJwtSecret, resolveInternalServiceKey } from '@onebridge/shared';

dotenv.config();

export interface RequirementsEnvConfig {
  nodeEnv: string;
  port: number;
  appUrl: string;
  mongoUri: string;
  jwtSecret: string;
  identityApiUrl: string;
  searchApiUrl: string;
  messagingApiUrl: string;
  organizationApiUrl: string;
  internalServiceKey: string;
}

export function loadAndValidateEnv(): RequirementsEnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    nodeEnv,
    port: parseInt(process.env.REQUIREMENTS_PORT || '4015', 10),
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_dev',
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    organizationApiUrl: process.env.ORGANIZATION_API_URL || 'http://localhost:4002',
    searchApiUrl: process.env.SEARCH_API_URL || 'http://localhost:4003',
    messagingApiUrl: process.env.MESSAGING_API_URL || 'http://localhost:4006',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
  };
}
