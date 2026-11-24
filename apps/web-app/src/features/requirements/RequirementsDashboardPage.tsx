'use client';

import React, { useEffect, useState } from 'react';
import type { Requirement } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { PostRequirementModal } from './PostRequirementModal';
import { CompareQuotesModal } from './CompareQuotesModal';
import { SupplierMatchedRfqs } from './SupplierMatchedRfqs';

interface RequirementsDashboardPageProps {
  companyId: string;
}

export const RequirementsDashboardPage: React.FC<RequirementsDashboardPageProps> = ({ companyId }) => {
  const [tab, setTab] = useState<'my' | 'opportunities'>('my');
  const [myRequirements, setMyRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [comparingRfq, setComparingRfq] = useState<Requirement | null>(null);

  const loadMyRequirements = async () => {
    try {
      const items = await apiClient.getMyRequirements(companyId);
      setMyRequirements(items || []);
    } catch {
      // error handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyRequirements();
  }, [companyId]);

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white mb-1">Buyer Requirements & RFQ Exchange</h1>
          <p className="text-xs text-gray-400">
            Post RFQs to find verified Indian suppliers or respond to inbound commercial opportunities.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsPostModalOpen(true)}
          className="px-4 py-2.5 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 transition-all shadow-sm self-start md:self-auto min-h-[44px]"
        >
          + Post Requirement
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#2D2D2D] mb-6 text-xs">
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`pb-3 px-3 font-semibold transition-all border-b-2 min-h-[44px] ${
            tab === 'my'
              ? 'border-[#F37021] text-[#F37021]'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          My Posted Requirements ({myRequirements.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('opportunities')}
          className={`pb-3 px-3 font-semibold transition-all border-b-2 min-h-[44px] ${
            tab === 'opportunities'
              ? 'border-[#F37021] text-[#F37021]'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Matched Opportunities (Supplier)
        </button>
      </div>

      {tab === 'my' ? (
        loading ? (
          <div className="p-8 text-center text-xs text-gray-400">Loading requirements...</div>
        ) : myRequirements.length === 0 ? (
          <div className="p-8 text-center bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-400">
            <p className="text-sm font-semibold text-gray-300 mb-1">No posted requirements</p>
            <p className="text-xs">
              Post your first RFQ to receive competitive quotes from verified suppliers in our network.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {myRequirements.map((req) => (
              <div
                key={req.id}
                className="p-5 rounded-xl bg-[#1A1A1A] border border-[#2D2D2D] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-sm text-gray-100">{req.title}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#262626] text-gray-300 uppercase">
                      {req.industry}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mb-2">
                    Delivery in <span className="text-gray-200">{req.deliveryCity}</span> • Posted on{' '}
                    {new Date(req.createdAt).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-gray-300 line-clamp-2">{req.description}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setComparingRfq(req)}
                    className="px-4 py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 min-h-[44px]"
                  >
                    Compare Quotes ({req.quoteCount || 0})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <SupplierMatchedRfqs orgId={companyId} />
      )}

      {/* Post Modal */}
      <PostRequirementModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        onRequirementCreated={loadMyRequirements}
        companyId={companyId}
      />

      {/* Compare Quotes Modal */}
      {comparingRfq && (
        <CompareQuotesModal
          isOpen={!!comparingRfq}
          onClose={() => setComparingRfq(null)}
          requirementId={comparingRfq.id}
          requirementTitle={comparingRfq.title}
          companyId={companyId}
          onQuoteAction={loadMyRequirements}
        />
      )}
    </div>
  );
};
