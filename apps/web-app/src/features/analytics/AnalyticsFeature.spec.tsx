// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import type {
  AnalyticsSummary,
  AnalyticsTimeseriesResponse,
  AnalyticsLeaderboardResponse,
} from '@onebridge/api-contracts';
import { AnalyticsFeature } from './AnalyticsFeature';
import { apiClient } from '../../api-client';

// Typed with the contract: a wrong shape here does not compile.
const summary: AnalyticsSummary = {
  period: '30d',
  totalViews: 1240,
  uniqueVisitors: 890,
  contactSaves: 186,
  leadsGenerated: 42,
  shares: 15,
  sourceBreakdown: { qr: 720, nfc: 340, direct: 130, social: 50 },
};

const timeseries: AnalyticsTimeseriesResponse = {
  period: '30d',
  interval: 'day',
  points: [
    { date: '2026-10-01', views: 40, saves: 6, leads: 1 },
    { date: '2026-10-02', views: 55, saves: 8, leads: 2 },
  ],
};

const leaderboard: AnalyticsLeaderboardResponse = {
  entries: [
    { rank: 1, cardId: 'card-1', seatId: 'seat-1', personName: 'Demo Person One', branchName: 'Mumbai HQ', views: 450, saves: 85, leads: 20 },
    { rank: 2, cardId: 'card-2', seatId: 'seat-2', personName: 'Demo Person Two', branchName: 'Bengaluru Branch', views: 320, saves: 45, leads: 12 },
  ],
};

const on = vi.hoisted(() => ({ features: new Set<string>() }));
vi.mock('../../flags/useFeatures', () => ({ useFeatures: () => on.features }));

const settle = () => act(async () => { await Promise.resolve(); });

describe('AnalyticsFeature Component (F23 Analytics)', () => {
  const tenantId = '01JACTENANTA00000000000000';

  beforeEach(() => {
    vi.clearAllMocks();
    on.features = new Set(['analytics_advanced']);

    vi.spyOn(apiClient, 'getAnalyticsSummary').mockResolvedValue(summary);
    vi.spyOn(apiClient, 'getAnalyticsTimeseries').mockResolvedValue(timeseries);
    vi.spyOn(apiClient, 'getAnalyticsLeaderboard').mockResolvedValue(leaderboard);
  });

  it('renders summary tiles with accurate KPI metrics', async () => {
    render(<AnalyticsFeature tenantId={tenantId} userRole="admin" />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Analytics & Insights')).toBeTruthy();
    expect(screen.getByText('1,240')).toBeTruthy(); // views
    expect(screen.getByText('186')).toBeTruthy(); // saves
    expect(screen.getByText('42')).toBeTruthy(); // leads
    expect(screen.getByText('15.0%')).toBeTruthy(); // save rate (186/1240 * 100)
    expect(screen.getByText('3.4%')).toBeTruthy(); // lead conversion rate (42/1240 * 100)
  });

  it('renders traffic channel breakdown percentages', async () => {
    render(<AnalyticsFeature tenantId={tenantId} userRole="admin" />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Traffic Channels')).toBeTruthy();
    expect(screen.getByText(/QR Code Scans/)).toBeTruthy();
    expect(screen.getByText(/NFC Card Taps/)).toBeTruthy();
    expect(screen.getByText(/WhatsApp \/ Social Sharing/)).toBeTruthy();
  });

  it('renders team card leaderboard for admins', async () => {
    render(<AnalyticsFeature tenantId={tenantId} userRole="admin" />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('Team Card Performance Leaderboard')).toBeTruthy();
    expect(screen.getByText('Demo Person One')).toBeTruthy();
    expect(screen.getByText('Demo Person Two')).toBeTruthy();
    expect(screen.getByText('Mumbai HQ')).toBeTruthy();
  });

  it('switches period when period button is clicked', async () => {
    render(<AnalyticsFeature tenantId={tenantId} userRole="admin" />);

    await act(async () => {
      await Promise.resolve();
    });

    const button7d = screen.getByText('7 Days');
    await act(async () => {
      fireEvent.click(button7d);
    });

    expect(apiClient.getAnalyticsSummary).toHaveBeenCalledWith(
      expect.objectContaining({ periodDays: 7 })
    );
  });

  it('shows the empty message for a company with no visits', async () => {
    vi.spyOn(apiClient, 'getAnalyticsSummary').mockResolvedValue({
      ...summary,
      totalViews: 0,
      contactSaves: 0,
      leadsGenerated: 0,
    });
    render(<AnalyticsFeature tenantId={tenantId} userRole="owner" />);
    await settle();

    expect(screen.getByText('No data for this period yet')).toBeTruthy();
    expect(screen.queryByText('Card Views')).toBeNull();
  });

  it('says it could not load, and shows no made-up zeros', async () => {
    vi.spyOn(apiClient, 'getAnalyticsSummary').mockRejectedValue(new Error('boom'));
    render(<AnalyticsFeature tenantId={tenantId} userRole="owner" />);
    await settle();

    expect(screen.getByRole('alert').textContent).toContain('Could not load. Try again.');
    expect(screen.queryByText('Card Views')).toBeNull();
    expect(screen.queryByText('No data for this period yet')).toBeNull();
  });

  it('keeps the totals when only the team table fails', async () => {
    vi.spyOn(apiClient, 'getAnalyticsLeaderboard').mockRejectedValue(new Error('boom'));
    render(<AnalyticsFeature tenantId={tenantId} userRole="owner" />);
    await settle();

    expect(screen.getByText('1,240')).toBeTruthy();
    expect(screen.getByText('Could not load. Try again.')).toBeTruthy();
  });

  it('does not crash on a response missing its lists', async () => {
    vi.spyOn(apiClient, 'getAnalyticsTimeseries').mockResolvedValue({} as AnalyticsTimeseriesResponse);
    vi.spyOn(apiClient, 'getAnalyticsLeaderboard').mockResolvedValue({} as AnalyticsLeaderboardResponse);
    render(<AnalyticsFeature tenantId={tenantId} userRole="owner" />);
    await settle();

    expect(screen.getByTestId('analytics-feature')).toBeTruthy();
  });

  it('shows only views, saves and leads while advanced analytics is off', async () => {
    on.features = new Set();
    render(<AnalyticsFeature tenantId={tenantId} userRole="owner" />);
    await settle();

    expect(screen.getByText('1,240')).toBeTruthy();
    expect(screen.getByText('Results by person')).toBeTruthy();
    expect(screen.getByText('Demo Person One')).toBeTruthy();
    expect(screen.queryByText('Traffic Channels')).toBeNull();
    expect(screen.queryByText('Daily Engagement Trend')).toBeNull();
    expect(screen.queryByText('Save Rate')).toBeNull();
    expect(screen.queryByText('Rank')).toBeNull();
    expect(apiClient.getAnalyticsTimeseries).not.toHaveBeenCalled();
  });
});
