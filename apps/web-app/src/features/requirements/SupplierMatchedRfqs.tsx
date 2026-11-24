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
        <div className="py-12 text-center text-xs text-gray-400">Finding matched opportunities...</div>
      ) : rfqs.length === 0 ? (
        <div className="p-8 text-center bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-400">
          <p className="text-sm font-semibold text-gray-300 mb-1">No matched buyer requirements</p>
          <p className="text-xs">
            When buyers submit requirements matching your industry category and service cities, they will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rfqs.map((rfq) => (
            <div
              key={rfq.id}
              className="p-5 rounded-xl bg-[#1A1A1A] border border-[#2D2D2D] hover:border-[#3D3D3D] transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-sm text-gray-100">{rfq.title}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#262626] text-gray-300 uppercase">
                      {rfq.industry}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mb-2">
                    Buyer: <span className="text-gray-200">{rfq.buyerName || 'Verified Buyer'}</span> • Delivery in{' '}
                    <span className="text-gray-200 font-semibold">{rfq.deliveryCity}</span>
                  </p>
                  <p className="text-xs text-gray-300 leading-relaxed">{rfq.description}</p>
                </div>

                <div className="text-right shrink-0">
                  {rfq.budgetRange && !rfq.budgetRange.hideFromSuppliers ? (
                    <div className="mb-2">
                      <span className="text-[10px] text-gray-400 block uppercase font-semibold">Budget</span>
                      <span className="text-sm font-bold text-emerald-400">
                        ₹{rfq.budgetRange.minPaise ? (rfq.budgetRange.minPaise / 100).toLocaleString('en-IN') : '0'} – ₹
                        {rfq.budgetRange.maxPaise ? (rfq.budgetRange.maxPaise / 100).toLocaleString('en-IN') : 'Open'}
                      </span>
                    </div>
                  ) : (
                    <div className="mb-2">
                      <span className="text-[10px] text-gray-400 block uppercase font-semibold">Budget</span>
                      <span className="text-xs font-semibold text-gray-400 italic">Competitive Bidding</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedRfq(rfq)}
                    className="px-4 py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 min-h-[44px]"
                  >
                    Submit Quote
                  </button>
                </div>
              </div>

              {rfq.neededBy && (
                <div className="text-[11px] text-gray-500 pt-2 border-t border-[#262626]">
                  Needed by: {new Date(rfq.neededBy).toLocaleDateString()}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Quote Submission Modal */}
      {selectedRfq && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-2xl p-6 max-w-lg w-full shadow-2xl text-white">
            <h2 className="text-base font-bold text-white mb-1">Submit Quote for RFQ</h2>
            <p className="text-xs text-gray-400 mb-4">{selectedRfq.title}</p>

            {error && <p className="text-xs text-red-400 mb-3">{error}</p>}

            <form onSubmit={handleSubmitQuote} className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-300 mb-1 font-semibold">Your Quote Amount (₹) *</label>
                <input
                  type="number"
                  required
                  aria-label="Quote Price"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 150000"
                  className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100"
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1 font-semibold">Lead Time (Days)</label>
                <input
                  type="number"
                  aria-label="Lead Time Days"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100"
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1 font-semibold">Proposal Statement & Terms *</label>
                <textarea
                  required
                  rows={4}
                  aria-label="Proposal Terms"
                  value={proposalText}
                  onChange={(e) => setProposalText(e.target.value)}
                  placeholder="Outline material specifications, payment terms, warranties..."
                  className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#2D2D2D]">
                <button
                  type="button"
                  onClick={() => setSelectedRfq(null)}
                  className="px-4 py-2 rounded-lg bg-[#262626] text-gray-300 font-medium min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !price || !proposalText.trim()}
                  className="px-5 py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold hover:brightness-105 disabled:opacity-50 min-h-[44px]"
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
