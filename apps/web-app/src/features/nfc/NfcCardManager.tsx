'use client';

import React, { useState } from 'react';
import type { PhysicalCardChip } from './types';

export interface NfcCardManagerProps {
  chips: PhysicalCardChip[];
  onDisableChip: (uid: string, reason: string) => Promise<void> | void;
  onOrderReplacement?: (chip: PhysicalCardChip) => void;
}

export const NfcCardManager: React.FC<NfcCardManagerProps> = ({
  chips,
  onDisableChip,
  onOrderReplacement,
}) => {
  const [reportingChip, setReportingChip] = useState<PhysicalCardChip | null>(null);
  const [disableReason, setDisableReason] = useState('lost');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirmDisable = async () => {
    if (!reportingChip) return;
    setIsSubmitting(true);
    try {
      await onDisableChip(reportingChip.uid, disableReason);
      setReportingChip(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (chips.length === 0) {
    return (
      <div className="p-12 text-center rounded-2xl bg-surface border border-line space-y-3">
        
        <h3 className="text-base font-bold text-ink">No physical cards active</h3>
        <p className="text-xs text-muted max-w-sm mx-auto">
          When physical cards are printed and delivered, their NFC chips will appear here with live activation and security controls.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-line flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-ink">Physical Card & Chip Management</h3>
            <p className="text-xs text-muted mt-0.5">
              Instant hardware security: deactivate lost chips to route taps to neutral privacy pages.
            </p>
          </div>
          <span className="text-xs font-mono text-muted">
            {chips.filter((c) => c.status === 'active').length} Active Chips
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-surface text-[11px] font-bold text-muted uppercase tracking-wider">
                <th className="py-4 px-6">Cardholder and card</th>
                <th className="py-4 px-6">Material</th>
                <th className="py-4 px-6">NFC Chip UID</th>
                <th className="py-4 px-6">Status</th>
                <th className="py-4 px-6 text-right">Security Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-strong text-sm">
              {chips.map((chip) => (
                <tr key={chip.uid} className="hover:bg-surface/50 transition-colors">
                  <td className="py-4 px-6">
                    <div className="font-bold text-ink">{chip.cardName}</div>
                    <div className="text-xs text-muted font-mono">Seat: {chip.seatId}</div>
                  </td>

                  <td className="py-4 px-6">
                    <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-selected text-ink border border-line">
                      {chip.material}
                    </span>
                  </td>

                  <td className="py-4 px-6 font-mono text-xs text-muted">
                    {chip.uid}
                  </td>

                  <td className="py-4 px-6">
                    {chip.status === 'active' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-won-bg text-status-won-text border border-line-strong">
                        <span className="w-1.5 h-1.5 rounded-full bg-status-won-bg" /> Active
                      </span>
                    )}
                    {chip.status === 'disabled' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-lost-bg text-status-lost-text border border-line-strong">
                        <span className="w-1.5 h-1.5 rounded-full bg-status-lost-bg" /> Disabled / Lost
                      </span>
                    )}
                    {chip.status === 'pending_activation' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-lost-bg text-status-lost-text border border-line-strong">
                        <span className="w-1.5 h-1.5 rounded-full bg-status-lost-bg" /> Pending Tap
                      </span>
                    )}
                  </td>

                  <td className="py-4 px-6 text-right space-x-2">
                    {chip.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => setReportingChip(chip)}
                        className="min-h-[44px] px-3.5 py-1.5 rounded-lg border border-line-strong text-xs font-medium text-status-lost-text hover:bg-status-lost-bg transition-colors"
                      >
                        Report Lost / Stolen
                      </button>
                    )}

                    {chip.status === 'disabled' && (
                      <button
                        type="button"
                        onClick={() => onOrderReplacement?.(chip)}
                        className="min-h-[44px] px-4 py-1.5 rounded-lg bg-action text-on-action text-xs font-bold hover:bg-action-hover transition-colors shadow-md"
                      >
                        Order Replacement (₹449)
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Lost / Stolen Deactivation Dialog */}
      {reportingChip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lost-dialog-title"
          className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-surface border border-line-strong rounded-2xl p-6 md:p-8 max-w-md w-full space-y-6 text-ink shadow-2xl">
            <div className="flex items-center gap-3 text-status-lost-text">
              
              <h3 id="lost-dialog-title" className="text-lg font-bold">
                Report Card Lost or Stolen?
              </h3>
            </div>

            <div className="p-4 rounded-xl bg-status-lost-bg border border-line-strong text-xs text-status-lost-text space-y-2">
              <p className="font-semibold text-status-lost-text">
                Zero Personal Data Privacy Invariant (F21 / D-NFC-LOST):
              </p>
              <p className="leading-relaxed text-status-lost-text">
                Deactivating this chip will immediately sever its connection to {reportingChip.cardName}&rsquo;s digital card. Anyone who taps or scans this physical card in the future will be redirected to a neutral privacy notice with zero personal or corporate contact details exposed.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-muted uppercase tracking-wider">
                Deactivation Reason
              </label>
              <select
                value={disableReason}
                onChange={(e) => setDisableReason(e.target.value)}
                className="w-full px-4 py-2.5 bg-surface border border-line rounded-xl text-sm text-ink"
              >
                <option value="lost">Lost Card</option>
                <option value="stolen">Stolen Card</option>
                <option value="damaged">Damaged / Defective NFC Chip</option>
                <option value="departed_employee">Departed Employee Custody Termination</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
              <button
                type="button"
                onClick={() => setReportingChip(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-selected"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmDisable}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-status-lost-bg text-ink font-bold text-xs hover:bg-status-lost-bg transition-colors shadow-lg"
              >
                {isSubmitting ? 'Deactivating...' : 'Confirm & Disable Chip'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
