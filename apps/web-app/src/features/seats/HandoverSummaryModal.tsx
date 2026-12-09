'use client';

import React from 'react';
import type { HandoverSummaryResponse } from '@onebridge/api-contracts';
import { CheckCircle2, X } from 'lucide-react';

export interface HandoverSummaryModalProps {
  summary: HandoverSummaryResponse | null;
  isOpen: boolean;
  onClose: () => void;
}

const ACTION_TEXT: Record<string, string> = {
  deactivated_message: 'Visitors see a short notice.',
  redirect_successor: 'Visitors are sent to the card of the person who took over.',
  redirect_company: 'Visitors are sent to your company page.',
};

/** What moved and what stayed after someone left. */
export const HandoverSummaryModal: React.FC<HandoverSummaryModalProps> = ({ summary, isOpen, onClose }) => {
  if (!isOpen || !summary) return null;
  const who = summary.offboardedPersonName?.trim() || 'The person';
  const revoked = summary.activeSessionsRevoked;
  const stats: Array<[string, number]> = [
    ['Views', summary.analyticsSummary?.totalCardViews ?? 0],
    ['Contacts saved', summary.analyticsSummary?.totalSaves ?? 0],
    ['Times shared', summary.analyticsSummary?.totalShares ?? 0],
  ];

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="handover-summary-title" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" data-testid="handover-summary-modal">
      <div className="relative flex max-h-full w-full max-w-lg flex-col overflow-y-auto rounded-[14px] border border-line bg-surface p-6 text-ink shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-status-won-bg text-status-won-text">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="handover-summary-title" className="text-lg font-bold">{`${who} has left. Nothing was lost.`}</h2>
              <p className="text-sm text-muted">Here is what stayed with the company.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] hover:bg-selected">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm">
          <div className="rounded-[12px] border border-line p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">Leads kept by the company</span>
              <span className="text-2xl font-bold tabular-nums" data-testid="leads-retained-count">{summary.leadsRetainedCount}</span>
            </div>
            <p className="mt-1 text-muted">
              {summary.leadsTransferredToSeatId ? 'They now sit with the person who took over.' : 'They stay in the company’s Leads.'}
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-2.5">
            {stats.map(([label, value]) => (
              <div key={label} className="rounded-[10px] border border-line bg-selected p-3">
                <dd className="text-xl font-bold tabular-nums">{value}</dd>
                <dt className="text-xs text-muted">{label}</dt>
              </div>
            ))}
          </dl>

          <div className="rounded-[12px] border border-line p-4">
            <p className="font-semibold">The card link</p>
            <p className="mt-1 text-muted">{ACTION_TEXT[summary.visitorAction] || summary.visitorAction}</p>
            {summary.redirectDestination ? <p className="mt-1 truncate text-xs text-muted">{summary.redirectDestination}</p> : null}
          </div>

          <p className="text-muted">
            {revoked === 0 ? `${who} had no open sign-ins.` : `${who} was signed out of ${revoked} ${revoked === 1 ? 'device' : 'devices'}.`}{' '}
            Recorded at {new Date(summary.offboardedAt).toLocaleTimeString()}.
          </p>
        </div>

        <div className="mt-6 flex justify-end border-t border-line pt-4">
          <button type="button" onClick={onClose} className="flex min-h-[44px] min-w-[100px] items-center justify-center rounded-[10px] bg-action px-5 text-sm font-bold text-on-action hover:bg-action-hover">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
