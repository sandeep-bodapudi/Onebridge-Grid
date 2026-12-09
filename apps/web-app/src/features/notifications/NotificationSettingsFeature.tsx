'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Globe,
  RefreshCw,
  Save,
} from 'lucide-react';
import { apiClient } from '../../api-client';
import type {
  NotificationPreferences,
  UpdateNotificationPreferencesRequest,
} from '@onebridge/api-contracts';

type ConfigurableCategory =
  | 'lead'
  | 'invite'
  | 'message'
  | 'access_request'
  | 'follow'
  | 'assignment'
  | 'kyb'
  | 'milestone'
  | 'nfc'
  | 'billing'
  | 'security'
  | 'legal'
  | 'lead_reminder'
  | 'lead_summary';

/** What a category is set to when the person has never saved it. The morning summary is off until turned on. */
const defaultsFor = (category: ConfigurableCategory) => {
  const on = category !== 'lead_summary';
  return { in_app: on, email: on, sms: on, whatsapp: on, push: on };
};

const CATEGORIES: Array<{ id: ConfigurableCategory; label: string; desc: string }> = [
  { id: 'lead', label: 'New leads', desc: 'When someone shares details via your digital cards' },
  { id: 'lead_reminder', label: 'Follow-up reminders', desc: 'At the time you set on a lead, by WhatsApp and email' },
  { id: 'lead_summary', label: 'Morning leads summary', desc: 'At 9 am: new leads yesterday and follow-ups due today. Off until you turn it on' },
  { id: 'invite', label: 'Team invitations', desc: 'Cards given to you and invitations to join a company' },
  { id: 'message', label: 'Chat messages', desc: 'Direct messages and offline enquiry replies' },
  { id: 'access_request', label: 'Access requests', desc: 'Colleagues asking to join your company' },
  { id: 'follow', label: 'Followers', desc: 'When a member or company follows your profile' },
  { id: 'assignment', label: 'Enquiry assignments', desc: 'Customer enquiries sent to your card' },
  { id: 'kyb', label: 'Business verification', desc: 'Updates on your business verification' },
  { id: 'milestone', label: 'Card milestones', desc: 'Card view and contact save milestones' },
  { id: 'nfc', label: 'NFC order status', desc: 'Card printing, encoding, and courier tracking' },
  { id: 'billing', label: 'Billing & invoices', desc: 'Subscription receipts, GST invoices, and renewal alerts' },
  { id: 'security', label: 'Security alerts', desc: 'New logins, MFA changes, and password updates (bypasses quiet hours)' },
  { id: 'legal', label: 'Legal & compliance', desc: 'Terms updates and compliance notices (bypasses quiet hours)' },
];

export const NotificationSettingsFeature: React.FC = () => {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchPrefs = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiClient.getNotificationPreferences();
      setPrefs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load preferences');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPrefs();
  }, []);

  const handleChannelToggle = (
    category: ConfigurableCategory,
    channel: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push'
  ) => {
    if (!prefs) return;
    const current = prefs.channels[category] ?? defaultsFor(category);
    setPrefs({
      ...prefs,
      channels: {
        ...prefs.channels,
        [category]: {
          ...current,
          [channel]: !current[channel],
        },
      },
    });
  };

  const handleQuietHoursToggle = () => {
    if (!prefs) return;
    setPrefs({
      ...prefs,
      quietHours: {
        ...prefs.quietHours,
        enabled: !prefs.quietHours.enabled,
      },
    });
  };

  const handleTimeChange = (field: 'start' | 'end', val: string) => {
    if (!prefs) return;
    setPrefs({
      ...prefs,
      quietHours: {
        ...prefs.quietHours,
        [field]: val,
      },
    });
  };

  const handleLocaleChange = (locale: 'en' | 'hi') => {
    if (!prefs) return;
    setPrefs({ ...prefs, locale });
  };

  const handleSave = async () => {
    if (!prefs || saving) return;
    try {
      setSaving(true);
      setError(null);
      setSuccess(null);
      const patch: UpdateNotificationPreferencesRequest = {
        channels: prefs.channels,
        quietHours: prefs.quietHours,
        locale: prefs.locale,
      };
      const updated = await apiClient.updateNotificationPreferences(patch);
      setPrefs(updated);
      setSuccess('Notification preferences saved successfully');
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-4" aria-busy="true">
        <div className="h-8 w-60 bg-selected rounded animate-pulse motion-reduce:animate-none" />
        <div className="h-40 bg-selected rounded-xl animate-pulse motion-reduce:animate-none" />
      </div>
    );
  }

  if (error && !prefs) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center space-y-4">
        <p className="text-status-lost-text text-sm">{error}</p>
        <button
          type="button"
          onClick={fetchPrefs}
          className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 rounded-lg bg-selected text-xs font-semibold text-ink hover:bg-selected"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (!prefs) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-8" data-testid="notification-settings-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Notification Preferences
          </h1>
          <p className="text-sm text-muted mt-1">
            Choose where and when you receive alerts across channels and quiet hours.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          data-testid="save-preferences-btn"
          className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-2 rounded-xl bg-action text-on-action font-bold text-sm shadow hover:opacity-95 disabled:opacity-50 transition-all"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Save preferences'}
        </button>
      </div>

      {success ? (
        <div
          role="status"
          className="p-4 rounded-xl border border-line-strong bg-status-won-bg text-status-won-text text-sm flex items-center gap-2.5"
        >
          <Check className="w-4 h-4 text-status-won-text shrink-0" aria-hidden="true" />
          {success}
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="p-4 rounded-xl border border-line-strong bg-status-lost-bg text-status-lost-text text-sm">
          {error}
        </div>
      ) : null}

      {/* Language Section */}
      <section className="p-6 rounded-2xl border border-line bg-surface space-y-4">
        <div className="flex items-center gap-3">
          <Globe className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-ink">Preferred Notification Language</h2>
            <p className="text-xs text-muted">
              Template notifications (email, SMS, in-app) will be rendered in this language.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => handleLocaleChange('en')}
            data-testid="locale-en-btn"
            className={`min-h-[44px] p-3 rounded-xl border text-sm font-semibold flex items-center justify-between transition-colors ${
              prefs.locale === 'en'
                ? 'border-ink bg-selected text-ink'
                : 'border-line bg-selected text-muted hover:bg-selected'
            }`}
          >
            <span>English</span>
            {prefs.locale === 'en' ? <Check className="w-4 h-4 text-ink" /> : null}
          </button>

          <button
            type="button"
            onClick={() => handleLocaleChange('hi')}
            data-testid="locale-hi-btn"
            className={`min-h-[44px] p-3 rounded-xl border text-sm font-semibold flex items-center justify-between transition-colors ${
              prefs.locale === 'hi'
                ? 'border-ink bg-selected text-ink'
                : 'border-line bg-selected text-muted hover:bg-selected'
            }`}
          >
            <span>हिन्दी (Hindi)</span>
            {prefs.locale === 'hi' ? <Check className="w-4 h-4 text-ink" /> : null}
          </button>
        </div>
      </section>

      {/* Quiet Hours Section */}
      <section className="p-6 rounded-2xl border border-line bg-surface space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-ink">Quiet Hours</h2>
              <p className="text-xs text-muted">
                Silence SMS, WhatsApp and Push alerts overnight. Critical security alerts and legal notices always bypass quiet hours.
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={prefs.quietHours.enabled}
              onChange={handleQuietHoursToggle}
              data-testid="quiet-hours-toggle"
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-line-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[14px] after:left-[2px] after:bg-surface after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-action" />
            <span className="ml-3 text-xs font-semibold text-ink">
              {prefs.quietHours.enabled ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </div>

        {prefs.quietHours.enabled ? (
          <div className="pt-3 border-t border-line flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted font-semibold">Start:</span>
              <input
                type="time"
                value={prefs.quietHours.start}
                onChange={(e) => handleTimeChange('start', e.target.value)}
                aria-label="Quiet hours start" data-testid="quiet-start-input"
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-line bg-selected text-ink text-xs font-semibold focus:outline-action"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted font-semibold">End:</span>
              <input
                type="time"
                value={prefs.quietHours.end}
                onChange={(e) => handleTimeChange('end', e.target.value)}
                aria-label="Quiet hours end" data-testid="quiet-end-input"
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-line bg-selected text-ink text-xs font-semibold focus:outline-action"
              />
            </div>

            <span className="text-xs text-muted ml-auto">
              Timezone: Indian Standard Time (IST, UTC+5:30)
            </span>
          </div>
        ) : null}
      </section>

      {/* Channel Matrix Section */}
      <section className="p-6 rounded-2xl border border-line bg-surface space-y-6">
        <div>
          <h2 className="text-base font-bold text-ink">Alert Channels by Category</h2>
          <p className="text-xs text-muted mt-0.5">
            Select which channels receive notifications for each type of activity.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" role="table">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="pb-3 font-semibold min-w-[200px]">Activity Category</th>
                <th className="pb-3 text-center font-semibold px-3">In-App</th>
                <th className="pb-3 text-center font-semibold px-3">Email</th>
                <th className="pb-3 text-center font-semibold px-3">SMS</th>
                <th className="pb-3 text-center font-semibold px-3">WhatsApp</th>
                <th className="pb-3 text-center font-semibold px-3">Push</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {CATEGORIES.map((cat) => {
                const row = prefs.channels[cat.id] ?? defaultsFor(cat.id);
                return (
                  <tr key={cat.id} className="hover:bg-selected transition-colors">
                    <td className="py-4 pr-4">
                      <div className="font-bold text-ink text-sm">{cat.label}</div>
                      <div className="text-xs text-muted">{cat.desc}</div>
                    </td>
                    {(['in_app', 'email', 'sms', 'whatsapp', 'push'] as const).map((channel) => (
                      <td key={channel} className="py-4 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleChannelToggle(cat.id, channel)}
                          data-testid={`toggle-${cat.id}-${channel}`}
                          aria-label={`${cat.label} via ${channel}`}
                          aria-pressed={row[channel]}
                          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors ${
                            row[channel]
                              ? 'bg-selected text-ink hover:bg-selected'
                              : 'bg-selected text-muted hover:bg-selected'
                          }`}
                        >
                          <Check
                            className={`w-4 h-4 ${row[channel] ? 'opacity-100' : 'opacity-0'}`}
                          />
                        </button>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
