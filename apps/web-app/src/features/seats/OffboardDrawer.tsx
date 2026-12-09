'use client';

import React, { useState } from 'react';
import type { OffboardVisitorAction, HandoverSummaryResponse } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { UserMinus, X, Loader2 } from 'lucide-react';

export interface OffboardDrawerProps {
  tenantId: string;
  seat: { id: string; title: string; personId?: string | null; personName?: string | null };
  availableSeats?: Array<{ id: string; title: string; name?: string | null }>;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (summary: HandoverSummaryResponse) => void;
}

const OPTIONS: Array<{ value: OffboardVisitorAction; id: string; title: string; hint: string }> = [
  { value: 'redirect_company', id: 'option-redirect-company', title: 'Send visitors to the company', hint: 'The card link opens your company page, so no one hits a dead end.' },
  { value: 'redirect_successor', id: 'option-redirect-successor', title: 'Hand over to someone', hint: 'The card link opens that person’s card, and the open follow-ups and leads move to them.' },
  { value: 'deactivated_message', id: 'option-deactivated-message', title: 'Show a short notice', hint: 'Visitors see a plain page with your message.' },
];

/** Someone left the company: choose who takes over, see what moves, confirm with their name. */
export const OffboardDrawer: React.FC<OffboardDrawerProps> = ({ tenantId, seat, availableSeats = [], isOpen, onClose, onSuccess }) => {
  const [visitorAction, setVisitorAction] = useState<OffboardVisitorAction>('redirect_company');
  const [customMessage, setCustomMessage] = useState('This person is no longer with the company.');
  const [successorSeatId, setSuccessorSeatId] = useState(availableSeats.find((s) => s.id !== seat.id)?.id || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const who = seat.personName?.trim() || 'this person';
  const firstName = seat.personName?.trim().split(/\s+/)[0] || 'this person';
  const otherSeats = availableSeats.filter((s) => s.id !== seat.id);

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
      setError(err instanceof Error ? err.message : 'We could not record this. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="offboard-drawer-title" className="fixed inset-0 z-50 flex justify-end bg-ink/50" data-testid="offboard-drawer">
      <div className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto bg-surface p-6 shadow-xl border-l border-line text-ink">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-selected">
              <UserMinus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="offboard-drawer-title" className="text-lg font-bold">{`Did ${who} leave the company?`}</h2>
              <p className="text-sm text-muted truncate">{seat.title}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] hover:bg-selected">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-[12px] border border-line bg-selected p-4 text-sm">
          <p className="font-semibold">What happens</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>{firstName} is signed out of everything within a minute.</li>
            <li>The card link, the leads and the numbers stay with the company.</li>
            <li>You choose below what visitors see when they open the old card.</li>
          </ul>
        </div>

        <form onSubmit={handleOffboard} className="mt-6 flex flex-1 flex-col justify-between gap-6">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold mb-1">When someone opens this card</legend>
            {OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-3 text-sm ${visitorAction === opt.value ? 'border-ink bg-selected' : 'border-line hover:bg-selected'}`}
              >
                <input
                  type="radio"
                  name="visitorAction"
                  value={opt.value}
                  checked={visitorAction === opt.value}
                  onChange={() => setVisitorAction(opt.value)}
                  className="mt-1 h-4 w-4 accent-action"
                  data-testid={opt.id}
                />
                <span className="flex-1 space-y-2">
                  <span className="block font-semibold">{opt.title}</span>
                  <span className="block text-muted">{opt.hint}</span>
                  {opt.value === 'deactivated_message' && visitorAction === opt.value ? (
                    <input
                      type="text"
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      aria-label="Notice for visitors"
                      className="min-h-[44px] w-full rounded-[10px] border border-line-strong bg-page px-3 text-sm"
                      data-testid="departure-message-input"
                    />
                  ) : null}
                  {opt.value === 'redirect_successor' && visitorAction === opt.value ? (
                    <select
                      value={successorSeatId}
                      onChange={(e) => setSuccessorSeatId(e.target.value)}
                      aria-label="Who takes over"
                      className="min-h-[44px] w-full rounded-[10px] border border-line-strong bg-page px-3 text-sm"
                      data-testid="successor-seat-select"
                    >
                      {otherSeats.length === 0 ? (
                        <option value="">No one else has a card yet</option>
                      ) : (
                        otherSeats.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name ? `${s.name}, ${s.title}` : s.title}
                          </option>
                        ))
                      )}
                    </select>
                  ) : null}
                </span>
              </label>
            ))}
            {error ? (
              <p role="alert" className="rounded-[10px] border border-line-strong bg-status-lost-bg p-3 text-sm font-medium text-status-lost-text">
                {error}
              </p>
            ) : null}
          </fieldset>

          <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="min-h-[44px] rounded-[10px] border border-line-strong px-5 text-sm font-semibold hover:bg-selected">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (visitorAction === 'redirect_successor' && !successorSeatId)}
              className="flex min-h-[44px] items-center gap-2 rounded-[10px] bg-action px-5 text-sm font-bold text-on-action hover:bg-action-hover disabled:opacity-50"
              data-testid="confirm-offboard-button"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {`Record that ${firstName} left`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
