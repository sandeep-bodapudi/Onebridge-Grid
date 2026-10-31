'use client';

import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  CheckCheck,
  CreditCard,
  FileText,
  Mail,
  MessageSquare,
  Radio,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { apiClient } from '../../api-client';
import type { Notification, NotificationCategory } from '@onebridge/api-contracts';

function categoryIcon(category: NotificationCategory) {
  switch (category) {
    case 'lead':
      return <UserPlus className="w-5 h-5 text-bridge-orange shrink-0" aria-hidden="true" />;
    case 'invite':
      return <Mail className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />;
    case 'message':
      return <MessageSquare className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'access_request':
      return <UserCheck className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />;
    case 'kyb':
      return <Shield className="w-5 h-5 text-purple-400 shrink-0" aria-hidden="true" />;
    case 'security':
      return <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'billing':
      return <CreditCard className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'nfc':
      return <Radio className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />;
    case 'milestone':
      return <Award className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />;
    case 'legal':
      return <FileText className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />;
    default:
      return <Bell className="w-5 h-5 text-warm-paper/70 shrink-0" aria-hidden="true" />;
  }
}

function formatRelativeTime(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHrs = Math.floor(diffMin / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

export interface NotificationsFeatureProps {
  onNavigate?: (url: string) => void;
}

export const NotificationsFeature: React.FC<NotificationsFeatureProps> = ({ onNavigate }) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState<boolean>(false);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.getNotifications({ status: filter });
      setNotifications(data.items);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchNotifications();
  }, [filter]);

  const handleMarkRead = async (notification: Notification) => {
    if (notification.status === 'read') {
      if (notification.actionUrl) {
        if (onNavigate) onNavigate(notification.actionUrl);
        else window.location.href = notification.actionUrl;
      }
      return;
    }

    try {
      const updated = await apiClient.markNotificationRead(notification.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, status: 'read', readAt: updated.readAt } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));

      if (notification.actionUrl) {
        if (onNavigate) onNavigate(notification.actionUrl);
        else window.location.href = notification.actionUrl;
      }
    } catch (err) {
      console.warn('Failed to mark notification read', err);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || actionInProgress) return;
    try {
      setActionInProgress(true);
      await apiClient.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, status: 'read', readAt: new Date().toISOString() })));
      setUnreadCount(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark all as read');
    } finally {
      setActionInProgress(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6" data-testid="notifications-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-warm-paper flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-bridge-orange" aria-hidden="true" />
            Notifications
            {unreadCount > 0 ? (
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-bridge-orange text-[#241A10]">
                {unreadCount} unread
              </span>
            ) : null}
          </h1>
          <p className="text-sm text-warm-paper/60 mt-1">
            Activity and alerts across your cards, leads, team and enquiries.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || actionInProgress}
            data-testid="mark-all-read-btn"
            className="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-lg border border-white/10 text-warm-paper hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            Mark all read
          </button>

          <a
            href="/settings/notifications"
            data-testid="notification-settings-link"
            className="min-h-[44px] px-3.5 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-lg border border-white/10 text-warm-paper/80 hover:text-warm-paper hover:bg-white/5 transition-colors"
            title="Notification preferences"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Preferences</span>
          </a>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          data-testid="filter-all-btn"
          className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
            filter === 'all'
              ? 'bg-bridge-orange text-[#241A10]'
              : 'bg-white/5 text-warm-paper/70 hover:text-warm-paper hover:bg-white/10'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          data-testid="filter-unread-btn"
          className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
            filter === 'unread'
              ? 'bg-bridge-orange text-[#241A10]'
              : 'bg-white/5 text-warm-paper/70 hover:text-warm-paper hover:bg-white/10'
          }`}
        >
          Unread only {unreadCount > 0 ? `(${unreadCount})` : ''}
        </button>
      </div>

      {/* Content states */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="p-4 rounded-xl border border-white/[0.08] bg-[#272425] flex gap-4 animate-pulse motion-reduce:animate-none"
            >
              <div className="w-10 h-10 rounded-lg bg-white/10 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/3 bg-white/10 rounded" />
                <div className="h-3 w-3/4 bg-white/5 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="p-6 rounded-xl border border-red-500/30 bg-red-950/20 text-center space-y-3"
        >
          <p className="text-sm text-red-200">{error}</p>
          <button
            type="button"
            onClick={fetchNotifications}
            className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-lg bg-white/10 text-xs font-semibold text-warm-paper hover:bg-white/20"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Try again
          </button>
        </div>
      ) : notifications.length === 0 ? (
        <div
          className="p-12 rounded-xl border border-white/[0.08] bg-[#272425]/50 text-center space-y-3"
          data-testid="empty-notifications"
        >
          <div className="w-12 h-12 mx-auto rounded-full bg-white/5 flex items-center justify-center text-warm-paper/40">
            <Bell className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-warm-paper">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </h2>
          <p className="text-xs text-warm-paper/60 max-w-sm mx-auto">
            {filter === 'unread'
              ? 'You have caught up with all your alerts.'
              : 'When leads share contact details, team members invite you, or enquiries arrive, they will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5" role="feed" aria-label="Notifications list">
          {notifications.map((n) => {
            const isUnread = n.status === 'unread';
            return (
              <div
                key={n.id}
                role="article"
                onClick={() => handleMarkRead(n)}
                data-testid={`notification-card-${n.id}`}
                className={`group p-4 rounded-xl border transition-all duration-150 cursor-pointer flex items-start gap-4 ${
                  isUnread
                    ? 'border-bridge-orange/40 bg-[#272425] hover:border-bridge-orange shadow-sm'
                    : 'border-white/[0.08] bg-[#211E1F] hover:bg-[#272425] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="p-2.5 rounded-lg bg-white/5 shrink-0 mt-0.5">
                  {categoryIcon(n.category)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-warm-paper truncate flex items-center gap-2">
                      {n.title}
                      {isUnread ? (
                        <span
                          className="w-2 h-2 rounded-full bg-bridge-orange shrink-0"
                          title="Unread"
                          aria-label="Unread"
                        />
                      ) : null}
                    </h3>
                    <time className="text-[11px] text-warm-paper/50 shrink-0">
                      {formatRelativeTime(n.createdAt)}
                    </time>
                  </div>

                  <p className="text-xs text-warm-paper/80 mt-1 leading-relaxed line-clamp-2">
                    {n.body}
                  </p>

                  {n.actionUrl ? (
                    <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-bridge-orange group-hover:underline">
                      <span>View details</span>
                      <span aria-hidden="true">&rarr;</span>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
