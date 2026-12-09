// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { NotificationsFeature } from './NotificationsFeature';
import { NotificationSettingsFeature } from './NotificationSettingsFeature';
import { apiClient } from '../../api-client';
import type { Notification, NotificationPreferences, PaginatedNotifications } from '@onebridge/api-contracts';

describe('NotificationsFeature & NotificationSettingsFeature', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state and then notifications list with category icons and relative time', async () => {
    const mockNotifications: Notification[] = [
      {
        id: 'notif-1',
        tenantId: 'tenant-1',
        recipientPersonId: 'person-1',
        category: 'lead',
        channels: ['in_app'],
        title: 'New lead from Rahul',
        body: 'Details received via QR code',
        actionUrl: '/dashboard/leads?id=lead-1',
        status: 'unread',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'notif-2',
        tenantId: 'tenant-1',
        recipientPersonId: 'person-1',
        category: 'invite',
        channels: ['in_app'],
        title: 'Acme Corp invitation',
        body: 'You are invited as Sales Lead',
        actionUrl: '/invite/claim',
        status: 'read',
        readAt: new Date().toISOString(),
        createdAt: new Date(Date.now() - 3600000).toISOString(),
      },
    ];

    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue({
      items: mockNotifications,
      total: 2,
      limit: 20,
      offset: 0,
      unreadCount: 1,
    } as PaginatedNotifications);

    const onNavigate = vi.fn();
    render(<NotificationsFeature onNavigate={onNavigate} />);

    expect(screen.getByTestId('notifications-page')).toBeTruthy();

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('New lead from Rahul')).toBeTruthy();
    expect(screen.getByText('Acme Corp invitation')).toBeTruthy();
    expect(screen.getByText('1 unread')).toBeTruthy();

    // Clicking unread notification marks read and navigates
    vi.spyOn(apiClient, 'markNotificationRead').mockResolvedValue({
      ...mockNotifications[0],
      status: 'read',
      readAt: new Date().toISOString(),
    });

    const card = screen.getByTestId('notification-card-notif-1');
    await act(async () => {
      fireEvent.click(card);
    });

    expect(apiClient.markNotificationRead).toHaveBeenCalledWith('notif-1');
    expect(onNavigate).toHaveBeenCalledWith('/dashboard/leads?id=lead-1');
  });

  it('renders empty state when no notifications exist', async () => {
    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue({
      items: [],
      total: 0,
      limit: 20,
      offset: 0,
      unreadCount: 0,
    } as PaginatedNotifications);

    render(<NotificationsFeature />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('empty-notifications')).toBeTruthy();
    expect(screen.getByText('No notifications yet')).toBeTruthy();
  });

  it('supports mark-all-read action', async () => {
    const mockNotifications: Notification[] = [
      {
        id: 'notif-1',
        tenantId: 'tenant-1',
        recipientPersonId: 'person-1',
        category: 'lead',
        channels: ['in_app'],
        title: 'New lead',
        body: 'Details received',
        status: 'unread',
        createdAt: new Date().toISOString(),
      },
    ];

    vi.spyOn(apiClient, 'getNotifications').mockResolvedValue({
      items: mockNotifications,
      total: 1,
      limit: 20,
      offset: 0,
      unreadCount: 1,
    } as PaginatedNotifications);

    vi.spyOn(apiClient, 'markAllNotificationsRead').mockResolvedValue({ updatedCount: 1 });

    render(<NotificationsFeature />);

    await act(async () => {
      await Promise.resolve();
    });

    const btn = screen.getByTestId('mark-all-read-btn');
    await act(async () => {
      fireEvent.click(btn);
    });

    expect(apiClient.markAllNotificationsRead).toHaveBeenCalled();
  });

  it('renders and updates preferences in NotificationSettingsFeature', async () => {
    const mockPrefs: NotificationPreferences = {
      recipientPersonId: 'person-1',
      tenantId: 'tenant-1',
      channels: {
        lead: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        invite: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        message: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        access_request: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        follow: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        assignment: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        kyb: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        milestone: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        nfc: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        billing: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        security: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        legal: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
      },
      quietHours: {
        enabled: true,
        start: '22:00',
        end: '07:00',
        timezone: 'Asia/Kolkata',
      },
      locale: 'en',
    };

    vi.spyOn(apiClient, 'getNotificationPreferences').mockResolvedValue(mockPrefs);
    vi.spyOn(apiClient, 'updateNotificationPreferences').mockResolvedValue(mockPrefs);

    render(<NotificationSettingsFeature />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId('notification-settings-page')).toBeTruthy();
    expect(screen.getByText('Quiet Hours')).toBeTruthy();
    expect(screen.getByText(/Critical security alerts and legal notices always bypass quiet hours/i)).toBeTruthy();
    expect(screen.getByText('Security alerts')).toBeTruthy();
    expect(screen.getByText('Card milestones')).toBeTruthy();
    expect(screen.getByText('NFC order status')).toBeTruthy();
    expect(screen.getByText('Billing & invoices')).toBeTruthy();

    // Change language to Hindi
    const hiBtn = screen.getByTestId('locale-hi-btn');
    await act(async () => {
      fireEvent.click(hiBtn);
    });

    // Save
    const saveBtn = screen.getByTestId('save-preferences-btn');
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    expect(apiClient.updateNotificationPreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'hi',
      })
    );
  });

  it('shows follow-up reminders on and the morning leads summary off until it is turned on', async () => {
    const prefs = {
      recipientPersonId: 'person-1',
      tenantId: 'tenant-1',
      channels: { lead: { in_app: true, email: true, sms: true, whatsapp: true, push: true } },
      quietHours: { enabled: false, start: '22:00', end: '07:00', timezone: 'Asia/Kolkata' },
      locale: 'en',
    } as unknown as NotificationPreferences;
    vi.spyOn(apiClient, 'getNotificationPreferences').mockResolvedValue(prefs);
    vi.spyOn(apiClient, 'updateNotificationPreferences').mockResolvedValue(prefs);
    render(<NotificationSettingsFeature />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('Follow-up reminders')).toBeTruthy();
    expect(screen.getByText('Morning leads summary')).toBeTruthy();
    expect(screen.getByTestId('toggle-lead_reminder-whatsapp').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('toggle-lead_summary-email').getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-lead_summary-email'));
    });
    expect(screen.getByTestId('toggle-lead_summary-email').getAttribute('aria-pressed')).toBe('true');
  });
});
