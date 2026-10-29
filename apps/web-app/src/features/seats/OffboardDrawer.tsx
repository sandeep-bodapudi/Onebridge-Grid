'use client';

import React, { useState } from 'react';
import type { OffboardVisitorAction, HandoverSummaryResponse } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { UserMinus, AlertTriangle, ShieldAlert, ArrowRight, X, Loader2 } from 'lucide-react';

export interface OffboardDrawerProps {
  tenantId: string;
  seat: { id: string; title: string; personId?: string | null };
  availableSeats?: Array<{ id: string; title: string }>;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (summary: HandoverSummaryResponse) => void;
}

export const OffboardDrawer: React.FC<OffboardDrawerProps> = ({
  tenantId,
  seat,
  availableSeats = [],
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [visitorAction, setVisitorAction] = useState<OffboardVisitorAction>('deactivated_message');
  const [customMessage, setCustomMessage] = useState('This employee is no longer with the company.');
  const [successorSeatId, setSuccessorSeatId] = useState(
    availableSeats.find((s) => s.id !== seat.id)?.id || ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleOffboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const summary = await apiClient.offboardSeat(tenantId, seat.id, {
        visitorAction,
        customMessage: visitorAction === 'deactivated_message' ? customMessage : undefined,
        successorSeatId: visitorAction === 'redirect_successor' ? successorSeatId : undefined,
        transferLeadsToSeatId: visitorAction === 'redirect_successor' ? successorSeatId : undefined,
      });
      onSuccess(summary);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to offboard employee');
    } finally {
      setIsSubmitting(false);
    }
  };

  const otherSeats = availableSeats.filter((s) => s.id !== seat.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offboard-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      data-testid="offboard-drawer"
    >
      <div className="relative flex h-full w-full max-w-lg flex-col bg-[#141314] p-6 shadow-2xl border-l border-white/10">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
              <UserMinus className="h-5 w-5" />
            </div>
            <div>
              <h2 id="offboard-drawer-title" className="text-base font-bold text-white">
                Offboard employee
              </h2>
              <p className="text-xs text-white/60">{seat.title} ({seat.id})</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Warning Policy Box */}
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            <span>Company Data & Immediate Revocation Notice</span>
          </div>
          <ul className="mt-2 list-inside list-disc space-y-1 text-amber-300/80">
            <li>All active sessions, tokens, and company access will be revoked within 1 minute.</li>
            <li>All leads, contacts, and card analytics belong strictly to the company and remain intact.</li>
            <li>Short link (/r/:code) will immediately re-point to your chosen visitor disposition below.</li>
          </ul>
        </div>

        {/* Form Body */}
        <form onSubmit={handleOffboard} className="mt-6 flex flex-1 flex-col justify-between space-y-6">
          <div className="space-y-4">
            <label className="block text-xs font-semibold text-white/80">
              When visitors scan or tap this card:
            </label>

            {/* Option 1: Deactivate with message */}
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                visitorAction === 'deactivated_message'
                  ? 'border-[#f37021] bg-white/[0.04]'
                  : 'border-white/10 bg-white/[0.01] hover:bg-white/[0.02]'
              }`}
            >
              <input
                type="radio"
                name="visitorAction"
                value="deactivated_message"
                checked={visitorAction === 'deactivated_message'}
                onChange={() => setVisitorAction('deactivated_message')}
                className="mt-1 h-4 w-4 text-[#f37021] focus:ring-[#f37021]"
                data-testid="option-deactivated-message"
              />
              <div className="flex-1 space-y-2">
                <span className="font-semibold text-white">Show departure notice</span>
                <p className="text-white/60">Visitors see a neutral page with a custom message.</p>
                {visitorAction === 'deactivated_message' && (
                  <input
                    type="text"
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="e.g. This employee is no longer with the company."
                    className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-xs text-white placeholder-white/40"
                    data-testid="departure-message-input"
                  />
                )}
              </div>
            </label>

            {/* Option 2: Forward to successor */}
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                visitorAction === 'redirect_successor'
                  ? 'border-[#f37021] bg-white/[0.04]'
                  : 'border-white/10 bg-white/[0.01] hover:bg-white/[0.02]'
              }`}
            >
              <input
                type="radio"
                name="visitorAction"
                value="redirect_successor"
                checked={visitorAction === 'redirect_successor'}
                onChange={() => setVisitorAction('redirect_successor')}
                className="mt-1 h-4 w-4 text-[#f37021] focus:ring-[#f37021]"
                data-testid="option-redirect-successor"
              />
              <div className="flex-1 space-y-2">
                <span className="font-semibold text-white">Forward to successor employee</span>
                <p className="text-white/60">Visitors and leads are automatically routed to the successor.</p>
                {visitorAction === 'redirect_successor' && (
                  <select
                    value={successorSeatId}
                    onChange={(e) => setSuccessorSeatId(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-xs text-white"
                    data-testid="successor-seat-select"
                  >
                    {otherSeats.length === 0 ? (
                      <option value="">No other seats available</option>
                    ) : (
                      otherSeats.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.id})
                        </option>
                      ))
                    )}
                  </select>
                )}
              </div>
            </label>

            {/* Option 3: Forward to company profile */}
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                visitorAction === 'redirect_company'
                  ? 'border-[#f37021] bg-white/[0.04]'
                  : 'border-white/10 bg-white/[0.01] hover:bg-white/[0.02]'
              }`}
            >
              <input
                type="radio"
                name="visitorAction"
                value="redirect_company"
                checked={visitorAction === 'redirect_company'}
                onChange={() => setVisitorAction('redirect_company')}
                className="mt-1 h-4 w-4 text-[#f37021] focus:ring-[#f37021]"
                data-testid="option-redirect-company"
              />
              <div>
                <span className="font-semibold text-white">Forward to company profile</span>
                <p className="text-white/60">Visitors are redirected to your verified company page.</p>
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/20 bg-red-950/30 p-3 text-xs font-medium text-red-300"
              >
                {error}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] rounded-lg border border-white/20 px-5 py-2.5 text-xs font-medium text-white hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (visitorAction === 'redirect_successor' && !successorSeatId)}
              className="flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              data-testid="confirm-offboard-button"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Offboard & Revoke Access
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
