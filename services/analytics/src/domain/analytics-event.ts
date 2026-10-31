import crypto from 'node:crypto';
import type { AnalyticsEventType } from '@onebridge/api-contracts';

export { AnalyticsEventType };

export interface RawAnalyticsEventDoc {
  id: string;
  tenantId: string;
  cardId: string;
  eventType: AnalyticsEventType;
  sourceTag: string;
  city?: string;
  deviceType?: string;
  sessionHash: string;
  occurredAt: Date;
  createdAt: Date;
}

export interface DailyRollupDoc {
  id: string; // ${tenantId}_${cardId}_${date}
  tenantId: string;
  cardId: string;
  date: string; // YYYY-MM-DD
  views: number;
  uniqueVisitors: number;
  saves: number;
  leads: number;
  shares: number;
  qrScans: number;
  nfcTaps: number;
  sourceCounts: Record<string, number>;
  updatedAt: Date;
}

export function computeDailySessionHash(ip: string, userAgent: string, dateStr: string, salt: string): string {
  const normIp = (ip || '0.0.0.0').trim();
  const normUa = (userAgent || 'unknown').trim();
  return crypto.createHash('sha256').update(`${normIp}:${normUa}:${dateStr}:${salt}`).digest('hex');
}
