import dotenv from 'dotenv';
import { resolveInternalServiceKey, resolveServiceJwtSecret } from '@onebridge/shared';
dotenv.config();

export interface PaymentsConfig {
  nodeEnv: string;
  port: number;
  appUrl: string;
  mongoUri: string;
  dbName: string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
  useFakeGateway: boolean;
  /** Same values as identity, to verify sign-ins and look up company roles. */
  jwtSecret?: string;
  identityApiUrl?: string;
  internalServiceKey?: string;
}

export function loadPaymentsConfig(): PaymentsConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    nodeEnv,
    port: parseInt(process.env.PORT || '4010', 10),
    appUrl: process.env.APP_URL || 'http://localhost:3000',
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/onebridge_grid',
    dbName: process.env.MONGODB_DB_NAME || 'onebridge_grid',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET,
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
    useFakeGateway: process.env.USE_FAKE_PAYMENT_GATEWAY === 'true' || nodeEnv !== 'production',
    jwtSecret: resolveServiceJwtSecret(nodeEnv, process.env.JWT_SECRET),
    identityApiUrl: process.env.IDENTITY_API_URL || 'http://localhost:4001',
    internalServiceKey: resolveInternalServiceKey(process.env.INTERNAL_SERVICE_KEY, nodeEnv),
  };
}

export const loadAndValidateEnv = loadPaymentsConfig;
