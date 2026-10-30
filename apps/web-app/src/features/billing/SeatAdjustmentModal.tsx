import React, { useState } from 'react';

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
      setError(err instanceof Error ? err.message : 'Failed to update seats');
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-lg rounded-xl border border-[#2d2a2e] bg-[#141214] p-6 md:p-8 text-[#F5F5F7] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2d2a2e] pb-4 mb-6">
          <div>
            <h2 id="seat-adjustment-title" className="text-xl font-bold text-[#FFFFFF]">
              Adjust Organization Seats
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Add or remove employee card custodians dynamically with prorated billing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] rounded-lg text-[#9CA3AF] hover:text-[#FFFFFF] hover:bg-[#2d2a2e] transition-colors flex items-center justify-center text-lg font-bold"
          >
            ✕
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded bg-red-950/60 border border-red-800 text-red-200 text-xs">
            {error}
          </div>
        )}

        {/* Current vs New seats counter */}
        <div className="rounded-lg border border-[#2d2a2e] bg-[#1c1917] p-4 mb-6">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF] mb-3">
            <span>Current Seats: {currentSeats}</span>
            <span>Plan Range: {minSeats} – {maxSeats} seats</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-base font-medium text-[#FFFFFF]">New Seats: {seats}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={seats <= minSeats}
                className="min-h-[44px] min-w-[44px] rounded-md border border-[#2d2a2e] bg-[#252224] text-[#FFFFFF] font-bold text-base hover:bg-[#2d2a2e] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                aria-label="- Seat"
              >
                -
              </button>
              <span className="w-12 text-center text-xl font-mono font-bold text-[#FFFFFF]">
                {seats}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                disabled={seats >= maxSeats}
                className="min-h-[44px] min-w-[44px] rounded-md border border-[#2d2a2e] bg-[#252224] text-[#FFFFFF] font-bold text-base hover:bg-[#2d2a2e] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                aria-label="+ Seat"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Live proration preview */}
        <div className="rounded-lg border border-[#2d2a2e] bg-[#171517] p-4 mb-6 text-xs text-[#D1D5DB] space-y-2">
          <div className="flex justify-between">
            <span className="text-[#9CA3AF]">Price per seat ({interval}):</span>
            <span className="font-mono text-[#FFFFFF]">{formatPaise(pricePerSeatPaise)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9CA3AF]">Seat change:</span>
            <span className={`font-mono font-semibold ${diffSeats >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {diffSeats > 0 ? `+${diffSeats}` : diffSeats} seats
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#2d2a2e] font-semibold text-sm">
            <span className="text-[#FFFFFF]">Estimated Adjustment:</span>
            <span className="font-mono text-[#f37021]">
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
            className="mb-6 rounded-lg border border-[#A04E08] bg-[#1c1917] p-3 text-xs text-[#D1D5DB]"
          >
            <span className="font-semibold text-[#FFFFFF] block mb-1">
              Read-Only Seat Warning:
            </span>
            Reducing seats below your active seat count will mark excess seats as read-only.
            No card, contact history, or employee lead data will ever be deleted.
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#2d2a2e] text-[#D1D5DB] hover:bg-[#201d20] font-medium text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting || seats === currentSeats}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#f37021] hover:bg-[#ff7a29] text-[#131213] font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#f37021]"
          >
            {isSubmitting ? 'Updating...' : 'Confirm Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
