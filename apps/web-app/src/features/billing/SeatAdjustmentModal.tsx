import React, { useState } from 'react';
import { X } from 'lucide-react';

export interface SeatAdjustmentModalProps {
  isOpen: boolean;
  currentSeats: number;
  allocatedSeats?: number;
  plan: string;
  interval: 'monthly' | 'annual';
  pricePerSeatPaise: number;
  onClose: () => void;
  onConfirm: (newSeats: number) => Promise<void>;
}

export function SeatAdjustmentModal({
  isOpen,
  currentSeats,
  allocatedSeats = currentSeats,
  plan,
  interval,
  pricePerSeatPaise,
  onClose,
  onConfirm,
}: SeatAdjustmentModalProps) {
  const [seats, setSeats] = useState<number>(currentSeats);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const minSeats = plan === 'business' ? 10 : 1;
  const maxSeats = plan === 'starter' ? 25 : 1000;

  const diffSeats = seats - currentSeats;
  const isDowngradeBelowAllocated = seats < allocatedSeats;

  const handleIncrement = () => {
    if (seats < maxSeats) {
      setSeats((prev) => prev + 1);
    }
  };

  const handleDecrement = () => {
    if (seats > minSeats) {
      setSeats((prev) => prev - 1);
    }
  };

  const handleConfirm = async () => {
    try {
      setIsSubmitting(true);
      setError(null);
      await onConfirm(seats);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'We could not change the number of cards. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatPaise = (paise: number) => {
    return `₹${Math.abs(Math.round(paise / 100)).toLocaleString('en-IN')}`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="seat-adjustment-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg rounded-xl border border-line bg-surface p-6 md:p-8 text-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-6">
          <div>
            <h2 id="seat-adjustment-title" className="text-xl font-bold text-ink">
              Change the number of cards
            </h2>
            <p className="text-xs text-muted mt-1">
              Add or remove employee card custodians dynamically with prorated billing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] rounded-lg text-muted hover:text-ink hover:bg-surface transition-colors flex items-center justify-center text-lg font-bold"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded bg-status-lost-bg border border-line-strong text-status-lost-text text-xs">
            {error}
          </div>
        )}

        {/* Current vs New seats counter */}
        <div className="rounded-lg border border-line bg-surface p-4 mb-6">
          <div className="flex items-center justify-between text-xs text-muted mb-3">
            <span>Current total: {currentSeats}</span>
            <span>Your plan allows {minSeats} to {maxSeats} cards</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-base font-medium text-ink">New total: {seats}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={seats <= minSeats}
                className="min-h-[44px] min-w-[44px] rounded-md border border-line bg-surface text-ink font-bold text-base hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                aria-label="One fewer card"
              >
                -
              </button>
              <span className="w-12 text-center text-xl font-mono font-bold text-ink">
                {seats}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                disabled={seats >= maxSeats}
                className="min-h-[44px] min-w-[44px] rounded-md border border-line bg-surface text-ink font-bold text-base hover:bg-surface disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                aria-label="One more card"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Live proration preview */}
        <div className="rounded-lg border border-line bg-surface p-4 mb-6 text-xs text-muted space-y-2">
          <div className="flex justify-between">
            <span className="text-muted">Price per card ({interval}):</span>
            <span className="font-mono text-ink">{formatPaise(pricePerSeatPaise)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Change:</span>
            <span className={`font-mono font-semibold ${diffSeats >= 0 ? 'text-status-won-text' : 'text-status-lost-text'}`}>
              {diffSeats > 0 ? `+${diffSeats}` : diffSeats} {Math.abs(diffSeats) === 1 ? 'card' : 'cards'}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-line font-semibold text-sm">
            <span className="text-ink">Estimated Adjustment:</span>
            <span className="font-mono text-ink">
              {diffSeats === 0
                ? '₹0'
                : `${diffSeats > 0 ? '+' : '-'}${formatPaise(diffSeats * pricePerSeatPaise)}`}
            </span>
          </div>
        </div>

        {/* Warning if reducing below allocated seats */}
        {isDowngradeBelowAllocated && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-line bg-surface p-3 text-xs text-muted"
          >
            <span className="font-semibold text-ink block mb-1">
              Some cards will stop being editable.
            </span>
            If you go below the cards you already have, the extra cards can still be seen but not edited.
            No card, contact history, or employee lead data will ever be deleted.
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-line text-muted hover:bg-surface font-medium text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting || seats === currentSeats}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-action hover:bg-action-hover text-on-action font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus:ring-2 focus:ring-action"
          >
            {isSubmitting ? 'Updating...' : 'Confirm Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
