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
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl max-w-3xl w-full p-6 md:p-8 space-y-6 text-[#f2efe9] shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🖨️</span>
              <h2 id="proof-modal-title" className="text-xl font-bold tracking-tight">
                Physical Print Proof Inspection
              </h2>
            </div>
            <p className="text-xs text-[#a39fa2] mt-1">
              Verify vector artwork, safe margins ($\ge 4$mm), and contrast ($\ge 4.5:1$). Print proofs are binding.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close proof preview"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#a39fa2] hover:text-[#f2efe9] hover:bg-[#282628] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Card Info & Proof Hash */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#201e20] border border-[#2d2b2d] text-xs">
          <div>
            <span className="text-[#a39fa2] block text-[11px] uppercase tracking-wider font-semibold">
              Cardholder & Material
            </span>
            <span className="font-bold text-[#f2efe9] text-sm">{cardName}</span>
            <span className="text-[#a39fa2] ml-2 font-mono uppercase">({material})</span>
          </div>
          <div>
            <span className="text-[#a39fa2] block text-[11px] uppercase tracking-wider font-semibold">
              SHA-256 Proof Hash
            </span>
            <span className="font-mono text-[11px] text-[#f37021] break-all">
              {proof.proofHash.substring(0, 24)}...
            </span>
          </div>
          <div>
            <span className="text-[#a39fa2] block text-[11px] uppercase tracking-wider font-semibold">
              Dimensions & Bleed
            </span>
            <span className="font-mono text-xs text-[#f2efe9]">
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
                ? 'bg-[#2b292b] text-[#f37021] border border-[#3e3c3e]'
                : 'text-[#a39fa2] hover:text-[#f2efe9] hover:bg-[#201e20]'
            }`}
          >
            Front Side (Identity & Logo)
          </button>
          <button
            type="button"
            onClick={() => setActiveSide('back')}
            className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSide === 'back'
                ? 'bg-[#2b292b] text-[#f37021] border border-[#3e3c3e]'
                : 'text-[#a39fa2] hover:text-[#f2efe9] hover:bg-[#201e20]'
            }`}
          >
            Back Side (QR & NFC Tap Target)
          </button>
        </div>

        {/* Artwork Stage Preview */}
        <div className="relative rounded-2xl bg-[#111011] border border-[#3e3c3e] p-8 flex items-center justify-center min-h-[260px] overflow-hidden shadow-inner">
          {/* Card Frame Simulating 90x54mm with 3mm bleed */}
          <div
            className="w-full max-w-[420px] aspect-[90/54] rounded-xl border border-dashed border-[#555255] relative p-6 flex flex-col justify-between shadow-2xl bg-[#181618]"
            data-testid="proof-preview-stage"
          >
            {/* Bleed indicators */}
            <div className="absolute top-1 left-2 text-[9px] font-mono text-[#736f72]">
              3mm Bleed Zone
            </div>
            <div className="absolute top-1 right-2 text-[9px] font-mono text-[#736f72]">
              90 × 54 mm Trim
            </div>

            {activeSide === 'front' ? (
              <div className="h-full flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded bg-[#f37021] text-[#131213] flex items-center justify-center font-bold text-xs">
                    OB
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#a39fa2]">
                    OneBridge Verified
                  </span>
                </div>
                <div>
                  <h4 className="text-lg font-extrabold text-[#f2efe9]">{cardName}</h4>
                  <p className="text-xs text-[#f37021] font-semibold">Digital Business Card</p>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#f2efe9]">Scan or Tap to Connect</div>
                  <div className="text-[10px] text-[#a39fa2]">obg.in/:code</div>
                  <div className="text-[9px] text-[#736f72] font-mono mt-2">
                    NFC NTAG213 Contactless
                  </div>
                </div>
                {/* QR Code Placeholder Box */}
                <div
                  className="w-20 h-20 bg-white rounded-lg p-1.5 flex flex-col items-center justify-center shadow-md"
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
        <div className="p-4 rounded-xl bg-[#222022] border border-[#3e3c3e] space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              id="proof-approval-checkbox"
              data-testid="proof-approval-checkbox"
              checked={hasApprovedCheckbox}
              onChange={(e) => setHasApprovedCheckbox(e.target.checked)}
              className="mt-1 h-5 w-5 rounded border-[#3e3c3e] bg-[#131213] text-[#f37021] focus:ring-[#f37021] focus:ring-offset-0 cursor-pointer"
            />
            <div className="text-xs text-[#d1ced0] leading-relaxed">
              <span className="font-bold text-[#f2efe9] block">
                Mandatory Proof Approval Handshake (F20 / D-PROOF-ORDER)
              </span>
              I confirm that I have inspected both sides of this physical card proof. All typography, names, QR position, safe margins, and brand contrast meet our corporate specifications. I understand orders cannot be paid or modified once proofs are approved.
            </div>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#2d2b2d]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628] transition-colors"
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
                ? 'bg-[#f37021] text-[#131213] hover:bg-[#ff7d2e] shadow-lg cursor-pointer'
                : 'bg-[#2a282a] text-[#736f72] border border-[#3e3c3e] cursor-not-allowed'
            }`}
          >
            {isApproving ? 'Approving Proof...' : 'Approve Proof & Continue to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};
