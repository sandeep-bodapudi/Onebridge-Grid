import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiClient } from './api-client';

describe('analytics requests', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('send the period the way the server reads it', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      return new Response('{}', { status: 200 });
    });

    await apiClient.getAnalyticsSummary({ periodDays: 7 });
    await apiClient.getAnalyticsTimeseries({ periodDays: 30 });
    await apiClient.getAnalyticsLeaderboard({ periodDays: 90 });

    expect(urls.map((u) => new URL(u).searchParams.get('period'))).toEqual(['7d', '30d', '90d']);
  });
});
