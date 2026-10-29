'use client';

import React from 'react';
import type { HandoverSummaryResponse } from '@onebridge/api-contracts';
import {
  CheckCircle2,
  Users,
  Eye,
  Bookmark,
  Share2,
  ShieldCheck,
  Clock,
  ArrowRight,
  X,
  Building,
} from 'lucide-react';

export interface HandoverSummaryModalProps {
  summary: HandoverSummaryResponse | null;
  isOpen: boolean;
  onClose: () => void;
}

export const HandoverSummaryModal: React.FC<HandoverSummaryModalProps> = ({
  summary,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !summary) return null;

  const actionLabels: Record<string, string> = {
    deactivated_message: 'Departure notice shown to visitors',
    redirect_successor: 'Redirected to successor card',
    redirect_company: 'Redirected to company profile',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="handover-summary-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      data-testid="handover-summary-modal"
    >
      <div className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141314] p-6 shadow-2xl text-white">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="handover-summary-title" className="text-base font-bold text-white">
                Offboarding & Handover Complete
              </h2>
              <p className="text-xs text-white/60">
                Seat {summary.seatId}
                {summary.offboardedPersonName ? ` • ${summary.offboardedPersonName}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary modal"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="mt-5 space-y-4 text-xs">
          {/* Security & Access SLA Badge */}
          <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-950/20 px-4 py-3 text-emerald-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              <span>Identity & Session Revocation</span>
            </div>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              {summary.activeSessionsRevoked} session{summary.activeSessionsRevoked === 1 ? '' : 's'} revoked (&lt; 1 min SLA)
            </span>
          </div>

          {/* Company Retention: Leads Card */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white/80 font-medium">
                <Users className="h-4 w-4 text-[#f37021]" />
                <span>Company Retained Leads</span>
              </div>
              <span className="text-xl font-bold text-white" data-testid="leads-retained-count">
                {summary.leadsRetainedCount}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-white/60">
              All leads remain company property.
              {summary.leadsTransferredToSeatId ? (
                <span className="text-[#f37021] block mt-0.5">
                  Transferred to successor seat ({summary.leadsTransferredToSeatId})
                </span>
              ) : (
                ' Retained under company archive.'
              )}
            </p>
          </div>

          {/* Analytics Summary Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 text-center">
              <Eye className="mx-auto h-4 w-4 text-white/50" />
              <div className="mt-1 text-base font-semibold text-white">
                {summary.analyticsSummary?.totalCardViews ?? 0}
              </div>
              <div className="text-[10px] text-white/50">Total Views</div>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 text-center">
              <Bookmark className="mx-auto h-4 w-4 text-white/50" />
              <div className="mt-1 text-base font-semibold text-white">
                {summary.analyticsSummary?.totalSaves ?? 0}
              </div>
              <div className="text-[10px] text-white/50">Contact Saves</div>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 text-center">
              <Share2 className="mx-auto h-4 w-4 text-white/50" />
              <div className="mt-1 text-base font-semibold text-white">
                {summary.analyticsSummary?.totalShares ?? 0}
              </div>
              <div className="text-[10px] text-white/50">Card Shares</div>
            </div>
          </div>

          {/* Visitor Short Link Repointing */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-[11px] font-medium text-white/70">Visitor Routing (/r/:code)</div>
            <div className="mt-1.5 flex items-center gap-2 text-white">
              <ArrowRight className="h-3.5 w-3.5 text-[#f37021]" />
              <span className="font-medium">
                {actionLabels[summary.visitorAction] || summary.visitorAction}
              </span>
            </div>
            {summary.redirectDestination && (
              <div className="mt-1 text-[11px] text-white/50 truncate">
                Destination: {summary.redirectDestination}
              </div>
            )}
          </div>

          {/* Performance Generation SLA Footer */}
          <div className="flex items-center justify-between text-[11px] text-white/40 pt-1">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              <span>Handover generated in {summary.generatedInMs}ms (&le; 5s SLA)</span>
            </div>
            <div>Offboarded at {new Date(summary.offboardedAt).toLocaleTimeString()}</div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 min-w-[100px] items-center justify-center rounded-xl bg-[#f37021] px-5 text-xs font-semibold text-[#131213] hover:bg-[#e06216] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
