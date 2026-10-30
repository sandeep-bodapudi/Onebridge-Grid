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
      <div className="p-12 text-center rounded-2xl bg-[#1a181a] border border-[#2d2b2d] space-y-3">
        <span className="text-3xl">💳</span>
        <h3 className="text-base font-bold text-[#f2efe9]">No physical cards active</h3>
        <p className="text-xs text-[#a39fa2] max-w-sm mx-auto">
          When physical cards are printed and delivered, their NFC chips will appear here with live activation and security controls.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl overflow-hidden shadow-xl">
        <div className="p-5 border-b border-[#2d2b2d] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#f2efe9]">Physical Card & Chip Management</h3>
            <p className="text-xs text-[#a39fa2] mt-0.5">
              Instant hardware security: deactivate lost chips to route taps to neutral privacy pages.
            </p>
          </div>
          <span className="text-xs font-mono text-[#a39fa2]">
            {chips.filter((c) => c.status === 'active').length} Active Chips
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2d2b2d] bg-[#201e20] text-[11px] font-bold text-[#a39fa2] uppercase tracking-wider">
                <th className="py-4 px-6">Cardholder & Seat</th>
                <th className="py-4 px-6">Material</th>
                <th className="py-4 px-6">NFC Chip UID</th>
                <th className="py-4 px-6">Status</th>
                <th className="py-4 px-6 text-right">Security Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2d2b2d] text-sm">
              {chips.map((chip) => (
                <tr key={chip.uid} className="hover:bg-[#201e20]/50 transition-colors">
                  <td className="py-4 px-6">
                    <div className="font-bold text-[#f2efe9]">{chip.cardName}</div>
                    <div className="text-xs text-[#a39fa2] font-mono">Seat: {chip.seatId}</div>
                  </td>

                  <td className="py-4 px-6">
                    <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#252325] text-[#d1ced0] border border-[#3e3c3e]">
                      {chip.material}
                    </span>
                  </td>

                  <td className="py-4 px-6 font-mono text-xs text-[#a39fa2]">
                    {chip.uid}
                  </td>

                  <td className="py-4 px-6">
                    {chip.status === 'active' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Active
                      </span>
                    )}
                    {chip.status === 'disabled' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-950/80 text-red-300 border border-red-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400" /> Disabled / Lost
                      </span>
                    )}
                    {chip.status === 'pending_activation' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-950/80 text-amber-300 border border-amber-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Pending Tap
                      </span>
                    )}
                  </td>

                  <td className="py-4 px-6 text-right space-x-2">
                    {chip.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => setReportingChip(chip)}
                        className="min-h-[44px] px-3.5 py-1.5 rounded-lg border border-red-900/60 text-xs font-medium text-red-400 hover:bg-red-950/40 transition-colors"
                      >
                        Report Lost / Stolen
                      </button>
                    )}

                    {chip.status === 'disabled' && (
                      <button
                        type="button"
                        onClick={() => onOrderReplacement?.(chip)}
                        className="min-h-[44px] px-4 py-1.5 rounded-lg bg-[#f37021] text-[#131213] text-xs font-bold hover:bg-[#ff7d2e] transition-colors shadow-md"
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
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#1f1d1f] border border-red-900/60 rounded-2xl p-6 md:p-8 max-w-md w-full space-y-6 text-[#f2efe9] shadow-2xl">
            <div className="flex items-center gap-3 text-red-400">
              <span className="text-2xl">🛡️</span>
              <h3 id="lost-dialog-title" className="text-lg font-bold">
                Report Card Lost or Stolen?
              </h3>
            </div>

            <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200 space-y-2">
              <p className="font-semibold text-red-100">
                Zero Personal Data Privacy Invariant (F21 / D-NFC-LOST):
              </p>
              <p className="leading-relaxed text-red-200/90">
                Deactivating this chip will immediately sever its connection to {reportingChip.cardName}&rsquo;s digital card. Anyone who taps or scans this physical card in the future will be redirected to a neutral privacy notice with zero personal or corporate contact details exposed.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider">
                Deactivation Reason
              </label>
              <select
                value={disableReason}
                onChange={(e) => setDisableReason(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
              >
                <option value="lost">Lost Card</option>
                <option value="stolen">Stolen Card</option>
                <option value="damaged">Damaged / Defective NFC Chip</option>
                <option value="departed_employee">Departed Employee Custody Termination</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#2d2b2d]">
              <button
                type="button"
                onClick={() => setReportingChip(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmDisable}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-500 transition-colors shadow-lg"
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
