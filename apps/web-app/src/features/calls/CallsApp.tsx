'use client';

import React, { useEffect, useState, useCallback } from 'react';
import type { CallRequest, CallRequestStatus } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface CallsAppProps {
  initialTab?: 'my' | 'org';
  companyId?: string;
  isOrgMember?: boolean;
}

export const CallsApp: React.FC<CallsAppProps> = ({
  initialTab = 'my',
  companyId,
  isOrgMember = false,
}) => {
  const [tab, setTab] = useState<'my' | 'org'>(initialTab);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [items, setItems] = useState<CallRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Propose modal state
  const [proposingCall, setProposingCall] = useState<CallRequest | null>(null);
  const [proposeDate, setProposeDate] = useState<string>('');
  const [proposeStartTime, setProposeStartTime] = useState<string>('11:00');
  const [proposeEndTime, setProposeEndTime] = useState<string>('11:30');

  // Outcome modal state
  const [outcomeCall, setOutcomeCall] = useState<CallRequest | null>(null);
  const [outcomeStatus, setOutcomeStatus] = useState<'connected' | 'unreachable' | 'rescheduled'>('connected');
  const [outcomeNotes, setOutcomeNotes] = useState<string>('');

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filter = statusFilter === 'all' ? undefined : statusFilter;
      if (tab === 'org' && companyId) {
        const res = await apiClient.getOrgCallRequests({ status: filter, limit: 50 }, companyId);
        setItems(res.items || []);
      } else {
        const res = await apiClient.getMyCallRequests({ status: filter, limit: 50 });
        setItems(res.items || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load call requests';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, companyId]);

  useEffect(() => {
    void loadCalls();
  }, [loadCalls]);

  const handleAcceptSlot = async (callId: string, slot: { start: string; end: string }) => {
    setActionLoadingId(callId);
    try {
      const updated = await apiClient.acceptCallRequest(callId, slot);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to accept call');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDecline = async (callId: string) => {
    const reason = prompt('Optional reason for declining:') || undefined;
    setActionLoadingId(callId);
    try {
      const updated = await apiClient.declineCallRequest(callId, reason);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to decline call');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCancel = async (callId: string) => {
    if (!confirm('Are you sure you want to cancel this call request?')) return;
    setActionLoadingId(callId);
    try {
      const updated = await apiClient.cancelCallRequest(callId, 'Cancelled by user');
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to cancel call');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRespondProposal = async (callId: string, action: 'accept' | 'decline') => {
    setActionLoadingId(callId);
    try {
      const updated = await apiClient.respondCallProposal(callId, action);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to respond to proposal');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleProposeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposingCall || !proposeDate) return;
    try {
      const start = new Date(`${proposeDate}T${proposeStartTime}:00`).toISOString();
      const end = new Date(`${proposeDate}T${proposeEndTime}:00`).toISOString();
      const updated = await apiClient.proposeCallSlot(proposingCall.id, [{ start, end }]);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setProposingCall(null);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to propose new time');
    }
  };

  const handleOutcomeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeCall) return;
    try {
      const updated = await apiClient.recordCallOutcome(outcomeCall.id, outcomeStatus, outcomeNotes.trim() || undefined);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setOutcomeCall(null);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to record outcome');
    }
  };

  const formatSlotTime = (slot: { start?: string; end?: string }) => {
    if (!slot.start || !slot.end) return 'Invalid slot';
    try {
      const s = new Date(slot.start);
      const e = new Date(slot.end);
      const dateStr = s.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      const startTime = s.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const endTime = e.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      return `${dateStr}, ${startTime} - ${endTime}`;
    } catch {
      return `${slot.start} - ${slot.end}`;
    }
  };

  const renderStatusBadge = (status: CallRequestStatus) => {
    const badgeColors: Record<CallRequestStatus, string> = {
      requested: 'bg-status-lost-bg text-status-lost-text border-line-strong',
      scheduled: 'bg-status-won-bg text-status-won-text border-line-strong',
      rescheduling: 'bg-selected text-muted border-line',
      completed: 'bg-selected text-muted border-line',
      declined: 'bg-status-lost-bg text-status-lost-text border-line-strong',
      cancelled: 'bg-selected text-muted border-line',
      expired: 'bg-selected text-muted border-line',
      missed: 'bg-status-lost-bg text-status-lost-text border-line-strong',
    };

    return (
      <span className={`text-xs px-2.5 py-1 rounded-full font-medium border uppercase tracking-wider ${badgeColors[status] || 'bg-selected text-muted'}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Calls & Callback Requests
          </h1>
          <p className="text-sm text-muted mt-1">
            Privacy-safe callback scheduling for Indian business identities (N11).
          </p>
        </div>

        {isOrgMember && companyId && (
          <div className="flex bg-surface p-1 rounded-xl border border-line">
            <button
              type="button"
              onClick={() => setTab('my')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                tab === 'my'
                  ? 'bg-action text-on-action'
                  : 'text-muted hover:text-ink'
              }`}
            >
              My Calls
            </button>
            <button
              type="button"
              onClick={() => setTab('org')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                tab === 'org'
                  ? 'bg-action text-on-action'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Company Queue
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {['all', 'requested', 'scheduled', 'rescheduling', 'completed', 'declined', 'cancelled'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors capitalize shrink-0 ${
              statusFilter === st
                ? 'bg-selected text-ink border-ink'
                : 'bg-surface text-muted border-line hover:text-ink'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 bg-status-lost-bg border border-line-strong text-status-lost-text text-sm rounded-xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-surface rounded-2xl animate-pulse border border-line" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-surface rounded-2xl border border-line p-8 space-y-2">
          <p className="text-base font-medium text-ink">No call requests found</p>
          <p className="text-xs text-muted">
            {tab === 'org'
              ? 'No incoming callback requests for the organization.'
              : 'You have no pending or scheduled calls.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((call) => (
            <div
              key={call.id}
              className="bg-surface border border-line rounded-2xl p-5 text-ink space-y-4 hover:border-line transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-selected text-ink border border-line uppercase">
                    {call.topic}
                  </span>
                  <span className="text-xs text-muted">
                    Requested on {new Date(call.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  {call.language && (
                    <span className="text-[11px] bg-selected text-muted px-2 py-0.5 rounded border border-line">
                      Language: {call.language}
                    </span>
                  )}
                </div>
                <div>{renderStatusBadge(call.status)}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-muted uppercase tracking-wider text-[11px] font-semibold block mb-1">
                    Scheduled / Requested Slot
                  </span>
                  {call.scheduledAt ? (
                    <div className="text-sm font-semibold text-status-won-text bg-status-won-bg p-2 rounded-lg border border-line-strong">
                      Confirmed: {new Date(call.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  ) : call.slots && call.slots.length > 0 ? (
                    <div className="space-y-1">
                      {call.slots.map((s, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-surface p-1.5 px-2.5 rounded-lg border border-line">
                          <span>{formatSlotTime(s)}</span>
                          {call.status === 'requested' && s.start && s.end && (
                            <button
                              type="button"
                              onClick={() => handleAcceptSlot(call.id, { start: s.start!, end: s.end! })}
                              disabled={actionLoadingId === call.id}
                              className="text-[11px] font-semibold text-ink hover:underline"
                            >
                              Choose this slot
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted">No slots provided</span>
                  )}
                </div>

                <div>
                  <span className="text-muted uppercase tracking-wider text-[11px] font-semibold block mb-1">
                    Requester Contact
                  </span>
                  {call.requesterPhone ? (
                    <div className="bg-surface p-2 rounded-lg border border-line text-sm font-mono text-ink">
                      {call.requesterPhone}
                    </div>
                  ) : (
                    <div className="bg-surface p-2 rounded-lg border border-line text-muted italic">
                      Confidential (Visible when scheduled)
                    </div>
                  )}

                  {call.note && (
                    <div className="mt-2 text-ink bg-surface p-2 rounded-lg border border-line">
                      <span className="text-muted font-medium block text-[10px] uppercase">Notes:</span>
                      {call.note}
                    </div>
                  )}
                </div>
              </div>

              {call.proposedAt && call.status === 'rescheduling' && (
                <div className="bg-selected border border-line p-3 rounded-xl text-xs space-y-2">
                  <span className="font-semibold text-muted block">Proposed Alternate Slot:</span>
                  <div className="space-y-1">
                    <div className="font-medium text-ink">
                      {new Date(call.proposedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleRespondProposal(call.id, 'accept')}
                      disabled={actionLoadingId === call.id}
                      className="px-3 py-1 rounded-lg bg-status-won-bg text-ink font-medium hover:bg-status-won-bg transition-colors"
                    >
                      Accept Proposal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondProposal(call.id, 'decline')}
                      disabled={actionLoadingId === call.id}
                      className="px-3 py-1 rounded-lg bg-status-lost-bg text-status-lost-text font-medium hover:bg-status-lost-bg transition-colors"
                    >
                      Decline Proposal
                    </button>
                  </div>
                </div>
              )}

              {/* Action buttons footer */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-line">
                {call.status === 'requested' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setProposingCall(call);
                        setProposeDate(call.slots?.[0]?.start?.split('T')[0] || '');
                      }}
                      disabled={actionLoadingId === call.id}
                      className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium hover:bg-selected transition-colors"
                    >
                      Propose Alternate Slot
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecline(call.id)}
                      disabled={actionLoadingId === call.id}
                      className="px-3 py-1.5 rounded-lg bg-status-lost-bg border border-line-strong text-status-lost-text text-xs font-medium hover:bg-status-lost-bg transition-colors"
                    >
                      Decline
                    </button>
                  </>
                )}

                {call.status === 'scheduled' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOutcomeCall(call);
                      setOutcomeNotes('');
                    }}
                    disabled={actionLoadingId === call.id}
                    className="px-3 py-1.5 rounded-lg bg-action text-on-action text-xs font-semibold hover:bg-action-hover transition-colors shadow-sm"
                  >
                    Record Outcome
                  </button>
                )}

                {['requested', 'scheduled', 'rescheduling'].includes(call.status) && (
                  <button
                    type="button"
                    onClick={() => handleCancel(call.id)}
                    disabled={actionLoadingId === call.id}
                    className="px-3 py-1.5 rounded-lg border border-line text-muted hover:text-ink text-xs font-medium hover:bg-selected transition-colors"
                  >
                    Cancel Call
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Propose Alternate Slot Modal */}
      {proposingCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
          <div className="bg-surface border border-line rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-ink">Propose Alternate Time</h3>
            <form onSubmit={handleProposeSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={proposeDate}
                  onChange={(e) => setProposeDate(e.target.value)}
                  className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={proposeStartTime}
                    onChange={(e) => setProposeStartTime(e.target.value)}
                    className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">End Time</label>
                  <input
                    type="time"
                    required
                    value={proposeEndTime}
                    onChange={(e) => setProposeEndTime(e.target.value)}
                    className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-ink"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProposingCall(null)}
                  className="px-4 py-2 rounded-xl border border-line text-xs font-medium hover:bg-selected"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-action text-on-action text-xs font-semibold hover:bg-action-hover"
                >
                  Send Proposal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Outcome Modal */}
      {outcomeCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
          <div className="bg-surface border border-line rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-ink">Record Call Outcome</h3>
            <form onSubmit={handleOutcomeSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Call Result</label>
                <select
                  value={outcomeStatus}
                  onChange={(e) => setOutcomeStatus(e.target.value as 'connected' | 'unreachable' | 'rescheduled')}
                  className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-ink"
                >
                  <option value="connected">Connected / Successful</option>
                  <option value="unreachable">Unreachable / No Answer</option>
                  <option value="rescheduled">Rescheduled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={outcomeNotes}
                  onChange={(e) => setOutcomeNotes(e.target.value)}
                  placeholder="Summary of the conversation..."
                  className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-ink resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOutcomeCall(null)}
                  className="px-4 py-2 rounded-xl border border-line text-xs font-medium hover:bg-selected"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-action text-on-action text-xs font-semibold hover:bg-action-hover"
                >
                  Save Outcome
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
