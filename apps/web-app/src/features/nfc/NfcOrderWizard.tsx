'use client';

import React, { useState } from 'react';
import {
  NFC_CATALOGUE,
  NfcMaterial,
  calculateNfcOrderPricing,
} from '@onebridge/shared/browser';
import type { DesignFamily, ShippingAddress, NfcOrder, NfcProof } from './types';
import { ProofReviewModal } from './ProofReviewModal';

export interface CardOption {
  id: string;
  seatId: string;
  name: string;
  roleTitle?: string;
}

export interface NfcOrderWizardProps {
  tenantId: string;
  cards: CardOption[];
  onOrderCreated?: (order: NfcOrder) => void;
  onCancel?: () => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Delhi',
  'Gujarat',
  'Karnataka',
  'Maharashtra',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'West Bengal',
];

export const NfcOrderWizard: React.FC<NfcOrderWizardProps> = ({
  tenantId,
  cards,
  onOrderCreated,
  onCancel: _onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedMaterial, setSelectedMaterial] = useState<NfcMaterial>('pvc');
  const [selectedFamily, setSelectedFamily] = useState<DesignFamily>('small_business');
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>(
    cards.length > 0 ? [cards[0].id] : []
  );
  const [shipping, setShipping] = useState<ShippingAddress>({
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: 'Maharashtra',
    postalCode: '',
  });

  // Proof Approval State
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [isProofApproved, setIsProofApproved] = useState(false);
  const [approvedProofHash, setApprovedProofHash] = useState<string | null>(null);
  const [mockProof, setMockProof] = useState<NfcProof | null>(null);

  // Pricing Calculation
  const quantity = selectedCardIds.length > 0 ? selectedCardIds.length : 1;
  const pricingItems = Array.from({ length: quantity }, () => ({ material: selectedMaterial }));
  const pricing = calculateNfcOrderPricing(pricingItems);
  const discountPercentage = Math.round(pricing.discountRate * 100);

  const handleToggleCard = (cardId: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
    // Any change in configuration invalidates previous proof approval
    setIsProofApproved(false);
    setApprovedProofHash(null);
  };

  const handleSelectAllCards = () => {
    if (selectedCardIds.length === cards.length) {
      setSelectedCardIds([]);
    } else {
      setSelectedCardIds(cards.map((c) => c.id));
    }
    setIsProofApproved(false);
    setApprovedProofHash(null);
  };

  const handleOpenProofModal = () => {
    // Generate simulated proof payload for review
    const card = cards.find((c) => selectedCardIds.includes(c.id)) || cards[0] || {
      id: 'preview-card',
      name: 'Corporate Cardholder',
    };

    setMockProof({
      id: `prf-${Date.now()}`,
      cardId: card.id,
      proofHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      frontSvg: '<svg viewBox="0 0 96 60"></svg>',
      backSvg: '<svg viewBox="0 0 96 60"></svg>',
      bleedMm: 3,
      trimWidthMm: 90,
      trimHeightMm: 54,
      approved: false,
    });
    setIsProofModalOpen(true);
  };

  const handleProofApproved = (hash: string) => {
    setIsProofApproved(true);
    setApprovedProofHash(hash);
    setIsProofModalOpen(false);
  };

  const handlePaymentCheckout = () => {
    if (!isProofApproved) {
      alert('Proof approval is required before payment can proceed.');
      return;
    }

    const createdOrder: NfcOrder = {
      id: `ord-${Date.now()}`,
      orderNumber: `OB-NFC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      tenantId,
      items: selectedCardIds.map((cardId) => {
        const c = cards.find((x) => x.id === cardId);
        return {
          cardId,
          seatId: c?.seatId || 'seat-1',
          cardName: c?.name || 'Cardholder',
          material: selectedMaterial,
          designFamily: selectedFamily,
          unitPricePaise: NFC_CATALOGUE[selectedMaterial].unitPricePaise,
          proofHash: approvedProofHash || undefined,
        };
      }),
      status: 'proof_approved',
      subtotalPaise: pricing.subtotalPaise,
      discountPaise: pricing.discountPaise,
      discountPercentage,
      taxPaise: pricing.taxPaise,
      totalPaise: pricing.totalPaise,
      shippingAddress: shipping,
      proofApprovedAt: new Date().toISOString(),
      proofApprovedBy: 'admin',
      createdAt: new Date().toISOString(),
    };

    onOrderCreated?.(createdOrder);
  };

  return (
    <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl p-6 md:p-8 space-y-8 text-[#f2efe9] shadow-xl">
      {/* Wizard Progress Stepper */}
      <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Order Physical NFC Cards</h2>
          <p className="text-xs text-[#a39fa2] mt-0.5">
            Configure card materials, select cardholders, inspect print proofs, and complete checkout.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-colors ${
                step === s
                  ? 'bg-[#f37021] text-[#131213]'
                  : step > s
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                  : 'bg-[#201e20] text-[#736f72] border border-[#2d2b2d]'
              }`}
            >
              {step > s ? '✓' : s}
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Material & Design Family */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#a39fa2]">
              1. Select Physical Material
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['pvc', 'wood', 'metal'] as NfcMaterial[]).map((mat) => {
                const item = NFC_CATALOGUE[mat];
                const isSelected = selectedMaterial === mat;
                return (
                  <button
                    key={mat}
                    type="button"
                    onClick={() => {
                      setSelectedMaterial(mat);
                      setIsProofApproved(false);
                    }}
                    className={`p-5 rounded-2xl border text-left flex flex-col justify-between transition-all min-h-[140px] ${
                      isSelected
                        ? 'bg-[#262426] border-[#f37021] ring-1 ring-[#f37021] shadow-lg'
                        : 'bg-[#1f1d1f] border-[#2d2b2d] hover:border-[#3e3c3e]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-base text-[#f2efe9]">{item.name}</span>
                        {isSelected && <span className="text-[#f37021] font-bold">●</span>}
                      </div>
                      <p className="text-xs text-[#a39fa2] mt-2 line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#2d2b2d] flex items-baseline justify-between">
                      <span className="text-lg font-extrabold text-[#f2efe9]">
                        ₹{(item.unitPricePaise / 100).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[11px] text-[#736f72]">per card</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Metal Advisory Warning */}
          {selectedMaterial === 'metal' && (
            <div
              className="p-4 rounded-xl bg-amber-950/40 border border-amber-800/80 text-amber-200 text-xs space-y-1"
              data-testid="metal-qr-advisory"
            >
              <div className="font-bold flex items-center gap-1.5 text-amber-300">
                <span>⚠️</span> Notice: Metal Cards Feature High-Density QR Codes Only
              </div>
              <p className="text-amber-200/90 leading-relaxed">
                Contactless NFC radio-frequency waves cannot reliably penetrate surgical stainless steel bodies. Metal cards are produced with high-contrast laser-etched QR code plates on the reverse (D-METAL-QR).
              </p>
            </div>
          )}

          {/* Design Family Selection */}
          <div className="space-y-3 pt-4 border-t border-[#2d2b2d]">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#a39fa2]">
              2. Select Design Family Layout
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'small_business' as const,
                  name: 'Small Business',
                  desc: 'High-visibility company logo and primary cardholder phone.',
                },
                {
                  id: 'medium_employee' as const,
                  name: 'Medium Employee',
                  desc: 'Structured hierarchy showing branch, department, and direct contact.',
                },
                {
                  id: 'owner_leadership' as const,
                  name: 'Owner & Leadership',
                  desc: 'Minimalist executive layout with direct digital presence.',
                },
              ].map((fam) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => {
                    setSelectedFamily(fam.id);
                    setIsProofApproved(false);
                  }}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    selectedFamily === fam.id
                      ? 'bg-[#262426] border-[#f37021] text-[#f2efe9]'
                      : 'bg-[#1f1d1f] border-[#2d2b2d] text-[#a39fa2] hover:text-[#f2efe9]'
                  }`}
                >
                  <div className="font-semibold text-sm text-[#f2efe9]">{fam.name}</div>
                  <div className="text-xs text-[#a39fa2] mt-1">{fam.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] transition-colors shadow-md"
            >
              Continue to Cardholders →
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Cardholder Selection & Live Volume Discounts */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#a39fa2]">
              Select Seats & Cards to Produce ({selectedCardIds.length} selected)
            </h3>
            <button
              type="button"
              onClick={handleSelectAllCards}
              className="text-xs text-[#f37021] font-semibold hover:underline"
            >
              {selectedCardIds.length === cards.length ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto space-y-2 border border-[#2d2b2d] rounded-xl p-3 bg-[#181618]">
            {cards.length === 0 ? (
              <div className="text-center py-6 text-xs text-[#a39fa2]">
                No digital cards created yet. Create cards in the Card Studio before ordering physical prints.
              </div>
            ) : (
              cards.map((card) => {
                const isChecked = selectedCardIds.includes(card.id);
                return (
                  <label
                    key={card.id}
                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-[#242224] border-[#f37021]/60'
                        : 'bg-[#1e1c1e] border-[#2d2b2d] hover:border-[#3e3c3e]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleCard(card.id)}
                        className="h-4 w-4 rounded border-[#3e3c3e] bg-[#131213] text-[#f37021] focus:ring-[#f37021]"
                      />
                      <div>
                        <div className="text-xs font-bold text-[#f2efe9]">{card.name}</div>
                        {card.roleTitle && (
                          <div className="text-[11px] text-[#a39fa2]">{card.roleTitle}</div>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#a39fa2]">
                      ₹{(NFC_CATALOGUE[selectedMaterial].unitPricePaise / 100).toLocaleString('en-IN')}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          {/* Pricing & Volume Discount Breakdown Panel */}
          <div
            className="p-5 rounded-2xl bg-[#201e20] border border-[#2d2b2d] space-y-3"
            data-testid="pricing-summary-panel"
          >
            <div className="flex items-center justify-between text-xs text-[#a39fa2]">
              <span>
                Subtotal ({quantity} × ₹{NFC_CATALOGUE[selectedMaterial].unitPricePaise / 100})
              </span>
              <span className="font-mono text-[#f2efe9]">
                ₹{(pricing.subtotalPaise / 100).toLocaleString('en-IN')}
              </span>
            </div>

            {pricing.discountPaise > 0 ? (
              <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold">
                <span className="flex items-center gap-1.5">
                  <span>🏷️</span> Volume Discount ({discountPercentage}% off)
                </span>
                <span className="font-mono">
                  -₹{(pricing.discountPaise / 100).toLocaleString('en-IN')}
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-[#736f72] flex items-center justify-between">
                <span>Volume Discount (0% under 50 cards)</span>
                <span>Add {Math.max(0, 50 - quantity)} more for 10% off</span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-[#a39fa2]">
              <span>Goods & Services Tax (18% GST SAC 852352)</span>
              <span className="font-mono text-[#f2efe9]">
                ₹{(pricing.taxPaise / 100).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="pt-3 border-t border-[#2d2b2d] flex items-center justify-between">
              <span className="text-sm font-bold text-[#f2efe9]">Total Payable</span>
              <span className="text-xl font-extrabold text-[#f37021] font-mono">
                ₹{(pricing.totalPaise / 100).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628]"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={selectedCardIds.length === 0}
              onClick={() => setStep(3)}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] disabled:opacity-50 transition-colors shadow-md"
            >
              Continue to Shipping →
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Shipping Address */}
      {step === 3 && (
        <div className="space-y-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#a39fa2]">
            Enter Courier Dispatch Address
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                Recipient Contact Name
              </label>
              <input
                type="text"
                required
                value={shipping.recipientName}
                onChange={(e) => setShipping({ ...shipping, recipientName: e.target.value })}
                placeholder="e.g. Ramesh Kumar (Admin Desk)"
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                Contact Phone Number
              </label>
              <input
                type="tel"
                required
                value={shipping.phone}
                onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                Address Line 1 (Building, Street, Landmark)
              </label>
              <input
                type="text"
                required
                value={shipping.line1}
                onChange={(e) => setShipping({ ...shipping, line1: e.target.value })}
                placeholder="Plot 104, OneBridge Plaza, Cyber City"
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                City
              </label>
              <input
                type="text"
                required
                value={shipping.city}
                onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                placeholder="Mumbai"
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                State
              </label>
              <select
                value={shipping.state}
                onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm text-[#f2efe9]"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#a39fa2] uppercase tracking-wider mb-1">
                Postal PIN Code
              </label>
              <input
                type="text"
                required
                value={shipping.postalCode}
                onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                placeholder="400001"
                className="w-full px-4 py-2.5 bg-[#131213] border border-[#3e3c3e] rounded-xl text-sm font-mono text-[#f2efe9]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628]"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={!shipping.recipientName || !shipping.line1 || !shipping.postalCode}
              onClick={() => setStep(4)}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] disabled:opacity-50 transition-colors shadow-md"
            >
              Review Proofs & Checkout →
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Proof Approval Handshake & Payment Trigger */}
      {step === 4 && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#201e20] border border-[#2d2b2d] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#f2efe9]">Mandatory Proof Approval</h3>
                <p className="text-xs text-[#a39fa2]">
                  Per OneBridge quality standards, proof approval is required before payment can be accepted.
                </p>
              </div>

              {isProofApproved ? (
                <span className="px-3 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-xs font-bold flex items-center gap-1.5">
                  ✓ Proof Approved
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-xs font-bold flex items-center gap-1.5">
                  ⚠️ Action Required
                </span>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#2d2b2d]">
              <span className="text-xs text-[#a39fa2]">
                Artwork proof status: {isProofApproved ? 'Approved & Locked' : 'Pending Review'}
              </span>
              <button
                type="button"
                data-testid="open-proof-modal-button"
                onClick={handleOpenProofModal}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2b292b] border border-[#3e3c3e] text-xs font-bold text-[#f2efe9] hover:border-[#f37021] transition-colors"
              >
                {isProofApproved ? 'Re-inspect Approved Proof' : 'Inspect & Approve Proof →'}
              </button>
            </div>
          </div>

          {/* Final Order Recap */}
          <div className="p-5 rounded-2xl bg-[#181618] border border-[#2d2b2d] space-y-2 text-xs">
            <div className="font-bold text-[#f2efe9] text-sm">Order Summary</div>
            <div className="flex justify-between text-[#a39fa2]">
              <span>Items ({quantity} cards):</span>
              <span className="text-[#f2efe9] uppercase font-mono">{selectedMaterial} / {selectedFamily}</span>
            </div>
            <div className="flex justify-between text-[#a39fa2]">
              <span>Shipping to:</span>
              <span className="text-[#f2efe9]">{shipping.recipientName}, {shipping.city} ({shipping.postalCode})</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#2d2b2d] text-base font-bold">
              <span>Grand Total (incl. 18% GST):</span>
              <span className="text-[#f37021] font-mono">₹{(pricing.totalPaise / 100).toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628]"
            >
              ← Back
            </button>

            {/* Invariant: strictly disabled until proof is approved */}
            <button
              type="button"
              data-testid="pay-now-button"
              disabled={!isProofApproved}
              onClick={handlePaymentCheckout}
              className={`min-h-[44px] px-8 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                isProofApproved
                  ? 'bg-[#f37021] text-[#131213] hover:bg-[#ff7d2e] shadow-xl cursor-pointer'
                  : 'bg-[#2a282a] text-[#736f72] border border-[#3e3c3e] cursor-not-allowed opacity-50'
              }`}
            >
              🔒 Pay with Razorpay (₹{(pricing.totalPaise / 100).toLocaleString('en-IN')})
            </button>
          </div>
        </div>
      )}

      {/* Proof Modal */}
      <ProofReviewModal
        isOpen={isProofModalOpen}
        proof={mockProof}
        cardName={cards[0]?.name || 'Corporate Employee'}
        material={selectedMaterial}
        onClose={() => setIsProofModalOpen(false)}
        onApprove={handleProofApproved}
      />
    </div>
  );
};
