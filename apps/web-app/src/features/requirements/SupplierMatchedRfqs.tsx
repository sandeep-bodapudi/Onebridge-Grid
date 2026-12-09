'use client';

import React, { useEffect, useState } from 'react';
import type { Requirement } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface SupplierMatchedRfqsProps {
  orgId: string;
}

export const SupplierMatchedRfqs: React.FC<SupplierMatchedRfqsProps> = ({ orgId }) => {
  const [rfqs, setRfqs] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRfq, setSelectedRfq] = useState<Requirement | null>(null);
  const [price, setPrice] = useState<string>('');
  const [leadTimeDays, setLeadTimeDays] = useState<string>('5');
  const [proposalText, setProposalText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMatched = async () => {
    if (!orgId) return;
    try {
      const page = await apiClient.getMatchedRequirements(orgId);
      setRfqs(page.items || []);
    } catch {
      // Error handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatched();
  }, [orgId]);

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRfq || !price || !proposalText.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await apiClient.submitQuoteResponse(
        selectedRfq.id,
        {
          pricePaise: Math.round(Number(price) * 100),
          availability: 'In Stock',
          leadTimeDays: Number(leadTimeDays) || 5,
          note: proposalText.trim(),
        },
        orgId
      );

      setSelectedRfq(null);
      setPrice('');
      setLeadTimeDays('5');
      setProposalText('');
      loadMatched();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit quote');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="py-12 text-center text-xs text-muted">Finding matched opportunities...</div>
      ) : rfqs.length === 0 ? (
        <div className="p-8 text-center bg-surface border border-line rounded-xl text-muted">
          <p className="text-sm font-semibold text-muted mb-1">No matched buyer requirements</p>
          <p className="text-xs">
            When buyers submit requirements matching your industry category and service cities, they will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rfqs.map((rfq) => (
            <div
              key={rfq.id}
              className="p-5 rounded-xl bg-surface border border-line hover:border-line transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-sm text-muted">{rfq.title}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-selected text-muted uppercase">
                      {rfq.industry}
                    </span>
                  </div>
                  <p className="text-xs text-muted mb-2">
                    Buyer: <span className="text-muted">{rfq.buyerName || 'Verified Buyer'}</span> • Delivery in{' '}
                    <span className="text-muted font-semibold">{rfq.deliveryCity}</span>
                  </p>
                  <p className="text-xs text-muted leading-relaxed">{rfq.description}</p>
                </div>

                <div className="text-right shrink-0">
                  {rfq.budgetRange && !rfq.budgetRange.hideFromSuppliers ? (
                    <div className="mb-2">
                      <span className="text-[10px] text-muted block uppercase font-semibold">Budget</span>
                      <span className="text-sm font-bold text-status-won-text">
                        ₹{rfq.budgetRange.minPaise ? (rfq.budgetRange.minPaise / 100).toLocaleString('en-IN') : '0'} – ₹
                        {rfq.budgetRange.maxPaise ? (rfq.budgetRange.maxPaise / 100).toLocaleString('en-IN') : 'Open'}
                      </span>
                    </div>
                  ) : (
                    <div className="mb-2">
                      <span className="text-[10px] text-muted block uppercase font-semibold">Budget</span>
                      <span className="text-xs font-semibold text-muted italic">Competitive Bidding</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedRfq(rfq)}
                    className="px-4 py-2 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 min-h-[44px]"
                  >
                    Submit Quote
                  </button>
                </div>
              </div>

              {rfq.neededBy && (
                <div className="text-[11px] text-muted pt-2 border-t border-line">
                  Needed by: {new Date(rfq.neededBy).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Quote Submission Modal */}
      {selectedRfq && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-line rounded-2xl p-6 max-w-lg w-full shadow-2xl text-ink">
            <h2 className="text-base font-bold text-ink mb-1">Submit Quote for RFQ</h2>
            <p className="text-xs text-muted mb-4">{selectedRfq.title}</p>

            {error && <p className="text-xs text-status-lost-text mb-3">{error}</p>}

            <form onSubmit={handleSubmitQuote} className="space-y-3 text-xs">
              <div>
                <label className="block text-muted mb-1 font-semibold">Your Quote Amount (₹) *</label>
                <input
                  type="number"
                  required
                  aria-label="Quote Price"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 150000"
                  className="w-full bg-surface border border-line rounded-lg p-2.5 text-xs text-muted"
                />
              </div>

              <div>
                <label className="block text-muted mb-1 font-semibold">Lead Time (Days)</label>
                <input
                  type="number"
                  aria-label="Lead Time Days"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full bg-surface border border-line rounded-lg p-2.5 text-xs text-muted"
                />
              </div>

              <div>
                <label className="block text-muted mb-1 font-semibold">Proposal Statement & Terms *</label>
                <textarea
                  required
                  rows={4}
                  aria-label="Proposal Terms"
                  value={proposalText}
                  onChange={(e) => setProposalText(e.target.value)}
                  placeholder="Outline material specifications, payment terms, warranties..."
                  className="w-full bg-surface border border-line rounded-lg p-2.5 text-xs text-muted"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setSelectedRfq(null)}
                  className="px-4 py-2 rounded-lg bg-selected text-muted font-medium min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !price || !proposalText.trim()}
                  className="px-5 py-2 rounded-lg bg-action text-ink font-bold hover:brightness-105 disabled:opacity-50 min-h-[44px]"
                >
                  {isSubmitting ? 'Submitting...' : 'Confirm & Submit Quote'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
