'use client';

import React from 'react';
import { NFC_CATALOGUE, NfcMaterial } from '@onebridge/shared/browser';

export interface NfcCatalogueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMaterial?: (material: NfcMaterial) => void;
}

export const NfcCatalogueModal: React.FC<NfcCatalogueModalProps> = ({
  isOpen,
  onClose,
  onSelectMaterial,
}) => {
  if (!isOpen) return null;

  const catalogueItems = Object.values(NFC_CATALOGUE);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalogue-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#1a181a] border border-[#2d2b2d] rounded-2xl max-w-4xl w-full p-6 md:p-8 space-y-8 text-[#f2efe9] shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2d2b2d] pb-5">
          <div>
            <h2 id="catalogue-modal-title" className="text-2xl font-bold tracking-tight">
              Physical NFC & Printed Card Catalogue
            </h2>
            <p className="text-sm text-[#a39fa2] mt-1">
              Premium physical cards for Indian enterprises. Precision-printed with 300 DPI vector artwork and 3mm bleed.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialogue"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#a39fa2] hover:text-[#f2efe9] hover:bg-[#282628] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Materials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {catalogueItems.map((item) => (
            <div
              key={item.material}
              className={`rounded-2xl border p-6 flex flex-col justify-between transition-all ${
                item.material === 'metal'
                  ? 'bg-gradient-to-b from-[#222022] to-[#181618] border-[#3e3c3e] shadow-lg'
                  : 'bg-[#1f1d1f] border-[#2d2b2d] hover:border-[#3e3c3e]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-2xl">
                    {item.material === 'pvc' ? '💳' : item.material === 'wood' ? '🪵' : '✨'}
                  </span>
                  <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#2a282a] text-[#f37021] border border-[#3e3c3e]">
                    {item.material}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-[#f2efe9]">{item.name}</h3>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-[#f2efe9]">
                      ₹{(item.unitPricePaise / 100).toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-[#a39fa2]">/ card + 18% GST</span>
                  </div>
                  <div className="text-[11px] text-[#736f72] mt-0.5">
                    Replacement: ₹{(item.replacementPricePaise / 100).toLocaleString('en-IN')}
                  </div>
                </div>

                <p className="text-xs text-[#a39fa2] leading-relaxed">
                  {item.description}
                </p>

                {item.requiresQrOnlyNotice && (
                  <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5 text-amber-300">
                      <span>⚠️</span> QR-Only Design Advisory
                    </div>
                    <p className="text-[11px] leading-tight text-amber-200/90">
                      NFC contactless tap is not guaranteed on metal cards due to metal shielding. Metal cards feature high-density QR code plates on the reverse.
                    </p>
                  </div>
                )}

                <ul className="space-y-2 pt-2 border-t border-[#2d2b2d] text-xs text-[#d1ced0]">
                  {item.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#f37021] font-bold">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                <button
                  type="button"
                  onClick={() => {
                    onSelectMaterial?.(item.material);
                    onClose();
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#f37021] text-[#131213] font-bold text-xs hover:bg-[#ff7d2e] transition-colors shadow-md"
                >
                  Order {item.material.toUpperCase()}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Volume Discount Tiers */}
        <div className="rounded-2xl bg-[#1f1d1f] border border-[#2d2b2d] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🏷️</span>
            <h4 className="text-sm font-bold text-[#f2efe9] uppercase tracking-wider">
              Automatic Volume Discounts
            </h4>
          </div>
          <p className="text-xs text-[#a39fa2]">
            Volume tier discounts apply automatically across mixed material orders during checkout.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-[#181618] border border-[#2d2b2d] text-center">
              <div className="text-xs text-[#a39fa2]">1 to 49 cards</div>
              <div className="text-lg font-bold text-[#f2efe9] mt-0.5">Standard Rate</div>
              <div className="text-[11px] text-[#736f72]">0% discount</div>
            </div>
            <div className="p-3 rounded-xl bg-[#181618] border border-[#3e3c3e] text-center relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-[#f37021] text-[#131213] text-[9px] font-black px-2 py-0.5 rounded-bl">
                POPULAR
              </div>
              <div className="text-xs text-[#a39fa2]">50 to 249 cards</div>
              <div className="text-lg font-bold text-[#f37021] mt-0.5">10% OFF</div>
              <div className="text-[11px] text-[#a39fa2]">Enterprise bulk</div>
            </div>
            <div className="p-3 rounded-xl bg-[#181618] border border-[#3e3c3e] text-center">
              <div className="text-xs text-[#a39fa2]">250+ cards</div>
              <div className="text-lg font-bold text-emerald-400 mt-0.5">20% OFF</div>
              <div className="text-[11px] text-[#a39fa2]">Large corporate deployment</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 rounded-xl border border-[#3e3c3e] text-xs font-semibold text-[#f2efe9] hover:bg-[#282628] transition-colors"
          >
            Close Catalogue
          </button>
        </div>
      </div>
    </div>
  );
};
