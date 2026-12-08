'use client';

import React, { useState } from 'react';
import { OpsGuard } from '../../src/ops-guard';
import { opsApi } from '../../src/ops-api';
import { useOpsList, errorText } from '../../src/use-ops-data';
import { LoadError } from '../../src/LoadError';

export type DeliveryChannel = 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';
export type DeliveryStatus = 'sent' | 'failed' | 'suppressed_quiet_hours' | 'retry_pending';

export interface AdminDeliveryLog {
  id: string;
  tenantId: string;
  notificationId: string;
  channel: DeliveryChannel;
  provider: string;
  providerId?: string;
  status: DeliveryStatus;
  attempts: number;
  nextAttemptAt?: string;
  attemptedAt: string;
  error?: string;
}

export default function NotificationsDeliveryPage() {
  return (
    <OpsGuard requiredRole="support">
      <DeliveryMonitor />
    </OpsGuard>
  );
}

function DeliveryMonitor() {
  const [selectedChannel, setSelectedChannel] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedErrorLog, setSelectedErrorLog] = useState<AdminDeliveryLog | null>(null);
  const [notificationBanner, setNotificationBanner] = useState<string | null>(null);

  const { items: logs, error, reload } = useOpsList(
    () => opsApi.listDeliveryLogs({ status: selectedStatus, channel: selectedChannel }),
    [selectedStatus, selectedChannel]
  );

  const { items: offChannels } = useOpsList(() => opsApi.offChannels(), []);

  // Stats calculation
  const totalSent = logs.filter((l) => l.status === 'sent').length;
  const totalFailed = logs.filter((l) => l.status === 'failed').length;
  const totalRetryPending = logs.filter((l) => l.status === 'retry_pending').length;
  const totalSuppressed = logs.filter((l) => l.status === 'suppressed_quiet_hours').length;

  // There is no endpoint to retry one delivery, so only "retry all pending" is offered.
  const handleRetryAllPending = async () => {
    try {
      const res = await opsApi.retryPendingDeliveries();
      setNotificationBanner(`Retry started for ${res.retriedCount} pending or failed deliveries.`);
      reload();
    } catch (err) {
      setNotificationBanner(errorText(err));
    }
    setTimeout(() => setNotificationBanner(null), 5000);
  };

  const filteredLogs = logs.filter((log) => {
    if (selectedChannel !== 'all' && log.channel !== selectedChannel) return false;
    if (selectedStatus !== 'all' && log.status !== selectedStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesTenant = log.tenantId.toLowerCase().includes(q);
      const matchesNotif = log.notificationId.toLowerCase().includes(q);
      const matchesProvider = log.provider.toLowerCase().includes(q);
      if (!matchesTenant && !matchesNotif && !matchesProvider) return false;
    }
    return true;
  });

  return (
    <>
      <LoadError message={error} onRetry={reload} />
      <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2d2b2d] pb-5">
          <div>
            <h1 className="text-2xl font-bold text-[#f2efe9] tracking-tight">Notification Delivery Monitor</h1>
            <p className="text-xs text-[#a39fa2] mt-1">
              Inspect multi-channel dispatches (Push, WhatsApp, SMS, Email, In-App), analyze failure reasons, and trigger retries.
            </p>
          </div>
          <button
            onClick={handleRetryAllPending}
            className="px-4 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] transition-all shadow-md self-start md:self-auto"
          >
            Retry All Pending ({totalRetryPending + totalFailed})
          </button>
        </div>

        {/* Banner Alert */}
        {notificationBanner && (
          <div className="p-3.5 bg-emerald-950/80 border border-emerald-700/80 rounded-xl text-emerald-200 text-xs flex items-center justify-between shadow-lg">
            <span>{notificationBanner}</span>
            <button
              onClick={() => setNotificationBanner(null)}
              className="text-emerald-400 hover:text-emerald-100 font-bold ml-4"
            >
              ✕
            </button>
          </div>
        )}

        {offChannels.length > 0 && (
          <p role="status" className="p-3.5 rounded-xl border border-amber-800 bg-amber-950/80 text-xs text-amber-200">
            Off on this server: {offChannels.map((c) => (c === 'sms' ? 'SMS' : 'browser notifications')).join(' and ')}. No
            provider keys are set, so nothing is sent on {offChannels.length > 1 ? 'them' : 'it'}.
          </p>
        )}

        {/* Health Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-[#a39fa2] uppercase tracking-wider block">Total Sent</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-400">{totalSent}</span>
              <span className="text-[10px] text-emerald-500/80 font-mono">delivered</span>
            </div>
          </div>
          <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-[#a39fa2] uppercase tracking-wider block">Failed Deliveries</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-rose-400">{totalFailed}</span>
              <span className="text-[10px] text-rose-500/80 font-mono">errors</span>
            </div>
          </div>
          <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-[#a39fa2] uppercase tracking-wider block">Retries Pending</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-amber-400">{totalRetryPending}</span>
              <span className="text-[10px] text-amber-500/80 font-mono">backoff queued</span>
            </div>
          </div>
          <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-[#a39fa2] uppercase tracking-wider block">Quiet Hours Suppressed</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-[#a39fa2]">{totalSuppressed}</span>
              <span className="text-[10px] text-zinc-500 font-mono">suppressed</span>
            </div>
          </div>
        </div>

        {/* Controls & Filters */}
        <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search by Tenant or Notification ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#131213] border border-[#3e3c3e] rounded-xl px-3.5 py-2 text-xs text-[#f2efe9] placeholder-[#736f73] focus:outline-none focus:border-[#f37021]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by channel"
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="bg-[#131213] border border-[#3e3c3e] rounded-xl px-3 py-2 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
            >
              <option value="all">All Channels</option>
              <option value="in_app">In-App</option>
              <option value="push">Web Push (VAPID)</option>
              <option value="whatsapp">WhatsApp Business</option>
              <option value="sms">SMS (DLT)</option>
              <option value="email">Transactional Email</option>
            </select>

            <select
              aria-label="Filter by status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-[#131213] border border-[#3e3c3e] rounded-xl px-3 py-2 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
            >
              <option value="all">All Statuses</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
              <option value="retry_pending">Retry Pending</option>
              <option value="suppressed_quiet_hours">Suppressed (Quiet Hours)</option>
            </select>
          </div>
        </div>

        {/* Delivery Logs Table */}
        <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#f2efe9]">
              <thead className="bg-[#201e20] text-[#a39fa2] border-b border-[#2d2b2d] font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Log ID</th>
                  <th className="px-4 py-3">Attempted At</th>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Error Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2b2d]">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-[#736f73]">
                      {error ? null : 'No delivery logs match the selected filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const isFailed = log.status === 'failed';
                    const isRetryPending = log.status === 'retry_pending';
                    const isSuppressed = log.status === 'suppressed_quiet_hours';
                    const isSent = log.status === 'sent';

                    return (
                      <tr key={log.id} className="hover:bg-[#201e20]/60 transition-colors">
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#f2efe9]">{log.id}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#d6d2d5]">
                          {new Date(log.attemptedAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#f2efe9]">{log.tenantId}</td>
                        <td className="px-4 py-3 font-medium">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#252325] border border-[#383638] text-[11px]">
                            {log.channel === 'push' && '📱 Push'}
                            {log.channel === 'whatsapp' && '💬 WhatsApp'}
                            {log.channel === 'sms' && '✉️ SMS'}
                            {log.channel === 'email' && '📧 Email'}
                            {log.channel === 'in_app' && '🔔 In-App'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[#a39fa2] font-mono text-[11px]">{log.provider}</td>
                        <td className="px-4 py-3">
                          {isSent && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                              SENT
                            </span>
                          )}
                          {isFailed && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/80 text-rose-300 border border-rose-800">
                              FAILED
                            </span>
                          )}
                          {isRetryPending && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-800">
                              RETRY PENDING
                            </span>
                          )}
                          {isSuppressed && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                              QUIET HOURS
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          {log.attempts} / 4
                        </td>
                        <td className="px-4 py-3 max-w-xs truncate text-[11px] text-[#a39fa2]">
                          {log.error ? (
                            <button
                              onClick={() => setSelectedErrorLog(log)}
                              className="text-rose-400 underline hover:text-rose-300 truncate max-w-xs block text-left"
                            >
                              {log.error}
                            </button>
                          ) : (
                            <span className="text-[#565356]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Error Detail Modal */}
        {selectedErrorLog && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-[#1a181a] border border-[#3e3c3e] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-3">
                <h3 className="font-bold text-sm text-[#f2efe9]">Delivery Failure Triage</h3>
                <button
                  onClick={() => setSelectedErrorLog(null)}
                  className="text-[#a39fa2] hover:text-[#f2efe9] text-sm"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[#736f73] block">Log ID</span>
                  <span className="font-mono text-[#f2efe9]">{selectedErrorLog.id}</span>
                </div>
                <div>
                  <span className="text-[#736f73] block">Notification ID</span>
                  <span className="font-mono text-[#f2efe9]">{selectedErrorLog.notificationId}</span>
                </div>
                <div>
                  <span className="text-[#736f73] block">Channel / Provider</span>
                  <span className="font-mono text-[#f2efe9]">
                    {selectedErrorLog.channel} / {selectedErrorLog.provider}
                  </span>
                </div>
                <div>
                  <span className="text-[#736f73] block">Error Message</span>
                  <pre className="mt-1 p-3 bg-[#131213] border border-rose-900/50 rounded-xl font-mono text-[11px] text-rose-300 whitespace-pre-wrap">
                    {selectedErrorLog.error}
                  </pre>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#2d2b2d]">
                <button
                  onClick={() => setSelectedErrorLog(null)}
                  className="px-4 py-2 rounded-xl bg-[#252325] text-[#d6d2d5] hover:bg-[#302e30] text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
