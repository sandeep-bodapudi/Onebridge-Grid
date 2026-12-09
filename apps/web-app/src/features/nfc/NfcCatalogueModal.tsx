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
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-surface border border-line rounded-2xl max-w-4xl w-full p-6 md:p-8 space-y-8 text-ink shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-5">
          <div>
            <h2 id="catalogue-modal-title" className="text-2xl font-bold tracking-tight">
              Physical NFC & Printed Card Catalogue
            </h2>
            <p className="text-sm text-muted mt-1">
              Premium physical cards for Indian enterprises. Precision-printed with 300 DPI vector artwork and 3mm bleed.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialogue"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-muted hover:text-ink hover:bg-selected transition-colors"
          >
            
          </button>
        </div>

        {/* Materials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {catalogueItems.map((item) => (
            <div
              key={item.material}
              className={`rounded-2xl border p-6 flex flex-col justify-between transition-all ${
                item.material === 'metal'
                  ? 'bg-gradient-to-b from-surface to-surface border-line shadow-lg'
                  : 'bg-surface border-line hover:border-line'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-2xl">
                    {item.material === 'pvc' ? '' : item.material === 'wood' ? '' : ''}
                  </span>
                  <span className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-selected text-ink border border-line">
                    {item.material}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-ink">{item.name}</h3>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-ink">
                      ₹{(item.unitPricePaise / 100).toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-muted">/ card + 18% GST</span>
                  </div>
                  <div className="text-[11px] text-muted mt-0.5">
                    Replacement: ₹{(item.replacementPricePaise / 100).toLocaleString('en-IN')}
                  </div>
                </div>

                <p className="text-xs text-muted leading-relaxed">
                  {item.description}
                </p>

                {item.requiresQrOnlyNotice && (
                  <div className="p-3 rounded-xl bg-status-lost-bg border border-line-strong text-xs text-status-lost-text space-y-1">
                    <div className="font-semibold flex items-center gap-1.5 text-status-lost-text">
                      QR-Only Design Advisory
                    </div>
                    <p className="text-[11px] leading-tight text-status-lost-text">
                      NFC contactless tap is not guaranteed on metal cards due to metal shielding. Metal cards feature high-density QR code plates on the reverse.
                    </p>
                  </div>
                )}

                <ul className="space-y-2 pt-2 border-t border-line text-xs text-ink">
                  {item.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2">
                      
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
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-action text-on-action font-bold text-xs hover:bg-action-hover transition-colors shadow-md"
                >
                  Order {item.material.toUpperCase()}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Volume Discount Tiers */}
        <div className="rounded-2xl bg-surface border border-line p-6 space-y-3">
          <div className="flex items-center gap-2">
            
            <h4 className="text-sm font-bold text-ink uppercase tracking-wider">
              Automatic Volume Discounts
            </h4>
          </div>
          <p className="text-xs text-muted">
            Volume tier discounts apply automatically across mixed material orders during checkout.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-surface border border-line text-center">
              <div className="text-xs text-muted">1 to 49 cards</div>
              <div className="text-lg font-bold text-ink mt-0.5">Standard Rate</div>
              <div className="text-[11px] text-muted">0% discount</div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-line text-center relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-action text-on-action text-[9px] font-black px-2 py-0.5 rounded-bl">
                POPULAR
              </div>
              <div className="text-xs text-muted">50 to 249 cards</div>
              <div className="text-lg font-bold text-ink mt-0.5">10% OFF</div>
              <div className="text-[11px] text-muted">Enterprise bulk</div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-line text-center">
              <div className="text-xs text-muted">250+ cards</div>
              <div className="text-lg font-bold text-status-won-text mt-0.5">20% OFF</div>
              <div className="text-[11px] text-muted">Large corporate deployment</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-selected transition-colors"
          >
            Close Catalogue
          </button>
        </div>
      </div>
    </div>
  );
};
