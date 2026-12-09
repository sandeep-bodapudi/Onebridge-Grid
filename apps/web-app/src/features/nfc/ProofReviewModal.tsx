'use client';

import React, { useState } from 'react';
import type { NfcProof } from './types';

export interface ProofReviewModalProps {
  isOpen: boolean;
  proof: NfcProof | null;
  cardName: string;
  material: string;
  onClose: () => void;
  onApprove: (proofHash: string) => Promise<void> | void;
  isApproving?: boolean;
}

export const ProofReviewModal: React.FC<ProofReviewModalProps> = ({
  isOpen,
  proof,
  cardName,
  material,
  onClose,
  onApprove,
  isApproving = false,
}) => {
  const [hasApprovedCheckbox, setHasApprovedCheckbox] = useState(false);
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');

  if (!isOpen || !proof) return null;

  const handleConfirm = async () => {
    if (!hasApprovedCheckbox) return;
    await onApprove(proof.proofHash);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-modal-title"
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-surface border border-line rounded-2xl max-w-3xl w-full p-6 md:p-8 space-y-6 text-ink shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div>
            <div className="flex items-center gap-2">
              
              <h2 id="proof-modal-title" className="text-xl font-bold tracking-tight">
                Physical Print Proof Inspection
              </h2>
            </div>
            <p className="text-xs text-muted mt-1">
              Verify vector artwork, safe margins ($\ge 4$mm), and contrast ($\ge 4.5:1$). Print proofs are binding.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close proof preview"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-muted hover:text-ink hover:bg-selected transition-colors"
          >
            
          </button>
        </div>

        {/* Card Info & Proof Hash */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-surface border border-line text-xs">
          <div>
            <span className="text-muted block text-[11px] uppercase tracking-wider font-semibold">
              Cardholder & Material
            </span>
            <span className="font-bold text-ink text-sm">{cardName}</span>
            <span className="text-muted ml-2 font-mono uppercase">({material})</span>
          </div>
          <div>
            <span className="text-muted block text-[11px] uppercase tracking-wider font-semibold">
              SHA-256 Proof Hash
            </span>
            <span className="font-mono text-[11px] text-ink break-all">
              {proof.proofHash.substring(0, 24)}...
            </span>
          </div>
          <div>
            <span className="text-muted block text-[11px] uppercase tracking-wider font-semibold">
              Dimensions & Bleed
            </span>
            <span className="font-mono text-xs text-ink">
              90×54 mm (3mm bleed)
            </span>
          </div>
        </div>

        {/* Side Tabs */}
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSide('front')}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSide === 'front'
                ? 'bg-selected text-ink border border-line'
                : 'text-muted hover:text-ink hover:bg-surface'
            }`}
          >
            Front Side (Identity & Logo)
          </button>
          <button
            type="button"
            onClick={() => setActiveSide('back')}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSide === 'back'
                ? 'bg-selected text-ink border border-line'
                : 'text-muted hover:text-ink hover:bg-surface'
            }`}
          >
            Back Side (QR & NFC Tap Target)
          </button>
        </div>

        {/* Artwork Stage Preview */}
        <div className="relative rounded-2xl bg-page border border-line p-8 flex items-center justify-center min-h-[260px] overflow-hidden shadow-inner">
          {/* Card Frame Simulating 90x54mm with 3mm bleed */}
          <div
            className="w-full max-w-[420px] aspect-[90/54] rounded-xl border border-dashed border-line relative p-6 flex flex-col justify-between shadow-2xl bg-surface"
            data-testid="proof-preview-stage"
          >
            {/* Bleed indicators */}
            <div className="absolute top-1 left-2 text-[9px] font-mono text-muted">
              3mm Bleed Zone
            </div>
            <div className="absolute top-1 right-2 text-[9px] font-mono text-muted">
              90 × 54 mm Trim
            </div>

            {activeSide === 'front' ? (
              <div className="h-full flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded bg-action text-on-action flex items-center justify-center font-bold text-xs">
                    OB
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-muted">
                    OneBridge Verified
                  </span>
                </div>
                <div>
                  <h4 className="text-lg font-extrabold text-ink">{cardName}</h4>
                  <p className="text-xs text-ink font-semibold">Digital Business Card</p>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-ink">Scan or Tap to Connect</div>
                  <div className="text-[10px] text-muted">obg.in/:code</div>
                  <div className="text-[9px] text-muted font-mono mt-2">
                    NFC NTAG213 Contactless
                  </div>
                </div>
                {/* QR Code Placeholder Box */}
                <div
                  className="w-20 h-20 bg-surface rounded-lg p-1.5 flex flex-col items-center justify-center shadow-md"
                  data-testid="proof-qr-box"
                >
                  <div className="w-full h-full border border-black/40 flex items-center justify-center text-[10px] text-black font-bold font-mono">
                    QR 20mm
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Proof Approval Invariant Notice */}
        <div className="p-4 rounded-xl bg-selected border border-line space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              id="proof-approval-checkbox"
              data-testid="proof-approval-checkbox"
              checked={hasApprovedCheckbox}
              onChange={(e) => setHasApprovedCheckbox(e.target.checked)}
              className="mt-1 h-5 w-5 rounded border-line bg-surface text-ink focus:ring-action focus:ring-offset-0 cursor-pointer"
            />
            <div className="text-xs text-ink leading-relaxed">
              <span className="font-bold text-ink block">
                Mandatory Proof Approval Handshake (F20 / D-PROOF-ORDER)
              </span>
              I confirm that I have inspected both sides of this physical card proof. All typography, names, QR position, safe margins, and brand contrast meet our corporate specifications. I understand orders cannot be paid or modified once proofs are approved.
            </div>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-selected transition-colors"
          >
            Back to Configuration
          </button>
          <button
            type="button"
            data-testid="approve-proof-button"
            disabled={!hasApprovedCheckbox || isApproving}
            onClick={handleConfirm}
            className={`min-h-[44px] px-6 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 ${
              hasApprovedCheckbox && !isApproving
                ? 'bg-action text-on-action hover:bg-action-hover shadow-lg cursor-pointer'
                : 'bg-selected text-muted border border-line cursor-not-allowed'
            }`}
          >
            {isApproving ? 'Approving Proof...' : 'Approve Proof & Continue to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};
