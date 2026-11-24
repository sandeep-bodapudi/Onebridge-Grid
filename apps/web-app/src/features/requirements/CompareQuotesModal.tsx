'use client';

import React, { useEffect, useState } from 'react';
import type { BuyerQuoteComparisonView, QuoteResponse } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface CompareQuotesModalProps {
  requirementId: string;
  requirementTitle: string;
  isOpen: boolean;
  onClose: () => void;
  onQuoteAction?: () => void;
  companyId?: string;
}

export const CompareQuotesModal: React.FC<CompareQuotesModalProps> = ({
  requirementId,
  requirementTitle,
  isOpen,
  onClose,
  onQuoteAction,
  companyId,
}) => {
  const [data, setData] = useState<BuyerQuoteComparisonView | null>(null);
  const [loading, setLoading] = useState(true);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const loadResponses = async () => {
    try {
      const view = await apiClient.getRequirementResponses(requirementId, companyId);
      setData(view);
    } catch {
      // Handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      loadResponses();
    }
  }, [requirementId, isOpen]);

  if (!isOpen) return null;

  const handleShortlist = async (respId: string) => {
    setActioningId(respId);
    try {
      await apiClient.shortlistQuote(requirementId, respId, companyId);
      loadResponses();
      onQuoteAction?.();
    } finally {
      setActioningId(null);
    }
  };

  const handleDecline = async (respId: string) => {
    setActioningId(respId);
    try {
      await apiClient.declineQuote(requirementId, respId, companyId);
      loadResponses();
      onQuoteAction?.();
    } finally {
      setActioningId(null);
    }
  };

  const quotes = data?.quotes || [];

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl text-white">
        <div className="flex items-start justify-between border-b border-[#2D2D2D] pb-4 mb-4">
          <div>
            <h2 className="text-base font-bold text-white">Compare Supplier Quotes</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              RFQ: <span className="text-[#F37021] font-semibold">{requirementTitle}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200 text-sm font-semibold"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-gray-400">Loading submitted quotes...</div>
        ) : quotes.length === 0 ? (
          <div className="py-12 text-center text-gray-400">
            <p className="text-sm font-semibold text-gray-200 mb-1">No supplier quotes yet</p>
            <p className="text-xs">
              Matched suppliers in this category have been notified. Quotes will appear here side-by-side as they arrive.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {quotes.map((quote: QuoteResponse) => {
              const priceInRupees = quote.pricePaise ? quote.pricePaise / 100 : 0;

              return (
                <div
                  key={quote.id}
                  className="bg-[#121212] border border-[#2D2D2D] rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-gray-100">
                        {quote.supplierCompanyName || quote.supplierTenantId}
                      </span>
                      {quote.isSupplierVerified && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#A04E08]/20 text-[#F37021] border border-[#A04E08]/50">
                          Verified
                        </span>
                      )}
                    </div>

                    {typeof quote.confirmedRelationshipsCount === 'number' && (
                      <div className="text-[11px] text-gray-400 mb-3">
                        🤝 {quote.confirmedRelationshipsCount} confirmed network relationships
                      </div>
                    )}

                    <div className="bg-[#1C1C1C] rounded-lg p-3 mb-3 border border-[#292929]">
                      <div className="text-xs text-gray-400">Quote Price</div>
                      <div className="text-lg font-bold text-[#F37021]">
                        ₹{priceInRupees.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-gray-300 mt-1">
                        ⏱ Delivery: {quote.leadTimeDays ? `${quote.leadTimeDays} days` : quote.availability}
                      </div>
                    </div>

                    <p className="text-xs text-gray-300 mb-3 leading-relaxed whitespace-pre-wrap">
                      {quote.note}
                    </p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#262626]">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={actioningId === quote.id || quote.status === 'shortlisted'}
                        onClick={() => handleShortlist(quote.id)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all min-h-[40px] ${
                          quote.status === 'shortlisted'
                            ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/40'
                            : 'bg-[#2B2B2B] text-gray-200 hover:bg-[#383838]'
                        }`}
                      >
                        {quote.status === 'shortlisted' ? '✓ Shortlisted' : 'Shortlist'}
                      </button>
                      <button
                        type="button"
                        disabled={actioningId === quote.id || quote.status === 'declined'}
                        onClick={() => handleDecline(quote.id)}
                        className="px-3 py-2 rounded-lg bg-[#1F1F1F] text-rose-400 hover:bg-[#2A2A2A] text-xs font-medium min-h-[40px]"
                      >
                        Decline
                      </button>
                    </div>

                    <a
                      href={`/messages?context=requirement&id=${requirementId}`}
                      className="block text-center w-full py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 min-h-[40px] flex items-center justify-center"
                    >
                      Reply in Chat
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
