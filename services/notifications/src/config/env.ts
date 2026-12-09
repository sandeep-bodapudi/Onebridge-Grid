import dotenv from 'dotenv';
import { resolveInternalServiceKey, resolveServiceJwtSecret } from '@onebridge/shared';

dotenv.config();

export interface NotificationsEnvConfig {
  nodeEnv: string;
  port: number;
  appUrl: string;
  mongoUri: string;
  identityApiUrl: string;
  messagingApiUrl?: string;
  cardsApiUrl?: string;
  internalServiceKey: string;
  jwtSecret?: string;
  emailEnv?: Record<string, string | undefined>;
}

const EMAIL_KEYS = ['EMAIL_PROVIDER', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_SECURE', 'EMAIL_FROM', 'EMAIL_REPLY_TO'];

export function loadAndValidateEnv(): NotificationsEnvConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const emailEnv: Record<string, string | undefined> = {};
  for (const key of EMAIL_KEYS) emailEnv[key] = process.env[key];

  return {
    nodeEnv,
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    port: parseInt(process.env.NOTIFICATIONS_PORT || '4008', 10),
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_dev',
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    messagingApiUrl: process.env.MESSAGING_API_URL || 'http://localhost:4007',
    cardsApiUrl: process.env.CARDS_API_URL || 'http://localhost:4003',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
    emailEnv,
  };
}
