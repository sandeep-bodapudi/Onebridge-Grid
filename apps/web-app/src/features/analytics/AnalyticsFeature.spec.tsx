// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { AnalyticsFeature } from './AnalyticsFeature';
import { apiClient } from '../../api-client';

describe('AnalyticsFeature Component (F23 Analytics)', () => {
  const tenantId = '01JACTENANTA00000000000000';

  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(apiClient, 'getAnalyticsSummary').mockResolvedValue({
      period: '30d',
      totalViews: 1240,
      uniqueVisitors: 890,
      contactSaves: 186,
      leadsGenerated: 42,
      shares: 15,
      sourceBreakdown: {
        qr: 720,
        nfc: 340,
        direct: 110,
        social: 50,
      },
    });

    vi.spyOn(apiClient, 'getAnalyticsTimeseries').mockResolvedValue({
      period: '30d',
      interval: 'day',
      points: [
        { date: '2026-10-01', views: 40, saves: 6, leads: 1 },
        { date: '2026-10-02', views: 55, saves: 8, leads: 2 },
      ],
    });

    vi.spyOn(apiClient, 'getAnalyticsLeaderboard').mockResolvedValue({
      entries: [
        {
          rank: 1,
          cardId: 'card-1',
          seatId: 'seat-1',
          personName: 'Aarav Patel',
          branchName: 'Mumbai HQ',
          views: 450,
          saves: 85,
          leads: 20,
        },
        {
          rank: 2,
          cardId: 'card-2',
          seatId: 'seat-2',
          personName: 'Sunita Reddy',
          branchName: 'Bengaluru Branch',
          views: 320,
          saves: 45,
          leads: 12,
        },
      ],
    });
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
    expect(screen.getByText('Aarav Patel')).toBeTruthy();
    expect(screen.getByText('Sunita Reddy')).toBeTruthy();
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
});
