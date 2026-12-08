// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import NotificationsDeliveryPage from '../app/notifications/page';
import { opsApi } from '../src/ops-api';
import { INITIAL_LOGS } from './fixtures/ops-data';

vi.mock('../src/ops-auth', () => ({
  useOpsSession: () => ({ personId: 'ops-1', platformRoles: ['support'], mfaVerified: true }),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('../src/ops-api', () => ({
  LOAD_FAILED: 'Could not load. Try again.',
  opsApi: { listDeliveryLogs: vi.fn(), retryPendingDeliveries: vi.fn(), offChannels: vi.fn() },
}));

describe('F22 Admin Console: Notification Delivery Monitor & Failure Triage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(opsApi.listDeliveryLogs).mockResolvedValue(INITIAL_LOGS);
    vi.mocked(opsApi.retryPendingDeliveries).mockResolvedValue({ retriedCount: 2 });
    vi.mocked(opsApi.offChannels).mockResolvedValue([]);
  });

  it('renders delivery health summary cards and the logs the API returns', async () => {
    render(<NotificationsDeliveryPage />);
    await screen.findByText('log-102');

    expect(screen.getByText('Notification Delivery Monitor')).toBeDefined();
    expect(screen.getByText('Total Sent')).toBeDefined();
    expect(screen.getByText('Failed Deliveries')).toBeDefined();
    expect(screen.getByText('Retries Pending')).toBeDefined();
    expect(screen.getByText('Quiet Hours Suppressed')).toBeDefined();

    // Check seed logs
    expect(screen.getByText('log-101')).toBeDefined();
    expect(screen.getByText('log-102')).toBeDefined();
    expect(screen.getByText('log-103')).toBeDefined();
    expect(screen.getByText('log-104')).toBeDefined();
    expect(screen.getByText('log-105')).toBeDefined();
  });

  it('says which channels are off on this server', async () => {
    vi.mocked(opsApi.offChannels).mockResolvedValue(['sms', 'push']);
    render(<NotificationsDeliveryPage />);
    expect(await screen.findByText(/Off on this server: SMS and browser notifications/)).toBeDefined();
  });

  it('filters delivery logs by channel', async () => {
    render(<NotificationsDeliveryPage />);
    await screen.findByText('log-102');

    const channelSelect = screen.getByLabelText('Filter by channel');
    fireEvent.change(channelSelect, { target: { value: 'whatsapp' } });

    // WhatsApp log should be visible
    expect(screen.getByText('log-102')).toBeDefined();
    // Others should be filtered out
    expect(screen.queryByText('log-101')).toBeNull();
    expect(screen.queryByText('log-103')).toBeNull();
  });

  it('filters delivery logs by status', async () => {
    render(<NotificationsDeliveryPage />);
    await screen.findByText('log-102');

    const statusSelect = screen.getByLabelText('Filter by status');
    fireEvent.change(statusSelect, { target: { value: 'suppressed_quiet_hours' } });

    expect(screen.getByText('log-104')).toBeDefined();
    expect(screen.getByText('QUIET HOURS')).toBeDefined();
    expect(screen.queryByText('log-101')).toBeNull();
    expect(screen.queryByText('log-102')).toBeNull();
  });

  it('opens failure triage modal upon clicking error message', async () => {
    render(<NotificationsDeliveryPage />);
    await screen.findByText('log-102');

    const errorLink = screen.getByText(/410 Gone: Push subscription expired/i);
    fireEvent.click(errorLink);

    expect(screen.getByText('Delivery Failure Triage')).toBeDefined();
    expect(screen.getAllByText('log-101').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('notif-lead-01')).toBeDefined();
  });

  it('offers no retry for a single delivery, which the server cannot do', async () => {
    render(<NotificationsDeliveryPage />);
    await screen.findByText('log-102');

    expect(screen.queryByText('Retry Now')).toBeNull();
  });

  it('triggers retry for all pending/failed logs', async () => {
    render(<NotificationsDeliveryPage />);
    await screen.findByText('log-102');

    const retryAllBtn = screen.getByText(/Retry All Pending/i);
    fireEvent.click(retryAllBtn);

    expect(await screen.findByText(/Retry started for 2 pending or failed deliveries\./i)).toBeDefined();
  });
});
