// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import NotificationsDeliveryPage from '../app/notifications/page';

vi.mock('../src/ops-api', () => ({
  opsApi: {
    listDeliveryLogs: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    retryPendingDeliveries: vi.fn().mockResolvedValue({ retriedCount: 2 }),
  },
}));

describe('F22 Admin Console: Notification Delivery Monitor & Failure Triage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock session with ops_reviewer role
    window.sessionStorage?.clear();
  });

  it('renders delivery health summary cards and initial seed logs', () => {
    render(<NotificationsDeliveryPage />);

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

  it('filters delivery logs by channel', () => {
    render(<NotificationsDeliveryPage />);

    const channelSelect = screen.getByLabelText('Filter by channel');
    fireEvent.change(channelSelect, { target: { value: 'whatsapp' } });

    // WhatsApp log should be visible
    expect(screen.getByText('log-102')).toBeDefined();
    // Others should be filtered out
    expect(screen.queryByText('log-101')).toBeNull();
    expect(screen.queryByText('log-103')).toBeNull();
  });

  it('filters delivery logs by status', () => {
    render(<NotificationsDeliveryPage />);

    const statusSelect = screen.getByLabelText('Filter by status');
    fireEvent.change(statusSelect, { target: { value: 'suppressed_quiet_hours' } });

    expect(screen.getByText('log-104')).toBeDefined();
    expect(screen.getByText('QUIET HOURS')).toBeDefined();
    expect(screen.queryByText('log-101')).toBeNull();
    expect(screen.queryByText('log-102')).toBeNull();
  });

  it('opens failure triage modal upon clicking error message', () => {
    render(<NotificationsDeliveryPage />);

    const errorLink = screen.getByText(/410 Gone: Push subscription expired/i);
    fireEvent.click(errorLink);

    expect(screen.getByText('Delivery Failure Triage')).toBeDefined();
    expect(screen.getAllByText('log-101').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('notif-lead-01')).toBeDefined();
  });

  it('triggers immediate retry on single failed log and updates UI status', () => {
    render(<NotificationsDeliveryPage />);

    const retryButtons = screen.getAllByText('Retry Now');
    expect(retryButtons.length).toBeGreaterThan(0);

    // Click retry on log-101
    fireEvent.click(retryButtons[0]);

    // Notification banner appears
    expect(screen.getByText(/Triggered immediate retry for delivery log/i)).toBeDefined();
  });

  it('triggers retry for all pending/failed logs', async () => {
    render(<NotificationsDeliveryPage />);

    const retryAllBtn = screen.getByText(/Retry All Pending/i);
    fireEvent.click(retryAllBtn);

    expect(await screen.findByText(/Successfully triggered retry for 2 pending\/failed deliveries\./i)).toBeDefined();
  });
});
