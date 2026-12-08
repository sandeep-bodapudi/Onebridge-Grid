import type { RawAnalyticsEventDoc } from './analytics-event.js';

export interface RollupIncrement {
  cardId: string;
  date: string; // YYYY-MM-DD
  views?: number;
  uniqueVisitors?: number;
  saves?: number;
  leads?: number;
  shares?: number;
  qrScans?: number;
  nfcTaps?: number;
  sourceTag?: string;
  /** Events behind `sourceTag` (1 when not given). */
  sourceHits?: number;
}

export interface AnalyticsSummaryResult {
  totalViews: number;
  uniqueVisitors: number;
  contactSaves: number;
  leadsGenerated: number;
  shares: number;
  sourceBreakdown: {
    qr: number;
    nfc: number;
    direct: number;
    social: number;
    [key: string]: number;
  };
}

export interface TimeseriesPointResult {
  date: string;
  views: number;
  saves: number;
  leads: number;
}

export interface LeaderboardEntryResult {
  cardId: string;
  views: number;
  saves: number;
  leads: number;
}

export interface AnalyticsStore {
  recordEvents(tenantId: string, events: RawAnalyticsEventDoc[]): Promise<void>;
  updateDailyRollups(tenantId: string, increments: RollupIncrement[]): Promise<void>;
  hasSessionVisited(tenantId: string, cardId: string, date: string, sessionHash: string): Promise<boolean>;
  getSummary(tenantId: string, cardIds: string[] | undefined, startDate: string, endDate: string): Promise<AnalyticsSummaryResult>;
  getTimeseries(tenantId: string, cardIds: string[] | undefined, startDate: string, endDate: string): Promise<TimeseriesPointResult[]>;
  getLeaderboard(tenantId: string, cardIds: string[] | undefined, limit: number, startDate: string, endDate: string): Promise<LeaderboardEntryResult[]>;
  purgeRawEventsBefore(olderThan: Date): Promise<number>;
}
