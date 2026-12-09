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
    <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-line rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl text-ink">
        <div className="flex items-start justify-between border-b border-line pb-4 mb-4">
          <div>
            <h2 className="text-base font-bold text-ink">Compare Supplier Quotes</h2>
            <p className="text-xs text-muted mt-0.5">
              RFQ: <span className="text-ink font-semibold">{requirementTitle}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-muted text-sm font-semibold"
          >
            
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-muted">Loading submitted quotes...</div>
        ) : quotes.length === 0 ? (
          <div className="py-12 text-center text-muted">
            <p className="text-sm font-semibold text-muted mb-1">No supplier quotes yet</p>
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
                  className="bg-surface border border-line rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-muted">
                        {quote.supplierCompanyName || quote.supplierTenantId}
                      </span>
                      {quote.isSupplierVerified && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-action/20 text-ink border border-line/50">
                          Verified
                        </span>
                      )}
                    </div>

                    {typeof quote.confirmedRelationshipsCount === 'number' && (
                      <div className="text-[11px] text-muted mb-3">
                         {quote.confirmedRelationshipsCount} confirmed network relationships
                      </div>
                    )}

                    <div className="bg-surface rounded-lg p-3 mb-3 border border-line">
                      <div className="text-xs text-muted">Quote Price</div>
                      <div className="text-lg font-bold text-ink">
                        ₹{priceInRupees.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-muted mt-1">
                        Delivery: {quote.leadTimeDays ? `${quote.leadTimeDays} days` : quote.availability}
                      </div>
                    </div>

                    <p className="text-xs text-muted mb-3 leading-relaxed whitespace-pre-wrap">
                      {quote.note}
                    </p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-line">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={actioningId === quote.id || quote.status === 'shortlisted'}
                        onClick={() => handleShortlist(quote.id)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all min-h-[40px] ${
                          quote.status === 'shortlisted'
                            ? 'bg-status-won-bg text-status-won-text border border-line-strong'
                            : 'bg-selected text-muted hover:bg-selected'
                        }`}
                      >
                        {quote.status === 'shortlisted' ? ' Shortlisted' : 'Shortlist'}
                      </button>
                      <button
                        type="button"
                        disabled={actioningId === quote.id || quote.status === 'declined'}
                        onClick={() => handleDecline(quote.id)}
                        className="px-3 py-2 rounded-lg bg-selected text-status-lost-text hover:bg-selected text-xs font-medium min-h-[40px]"
                      >
                        Decline
                      </button>
                    </div>

                    <a
                      href={`/messages?context=requirement&id=${requirementId}`}
                      className="block text-center w-full py-2 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 min-h-[40px] flex items-center justify-center"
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
