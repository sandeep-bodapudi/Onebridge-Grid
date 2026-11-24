'use client';

import React, { useEffect, useState } from 'react';
import type { Relationship, Endorsement } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { ProposeRelationshipModal } from './ProposeRelationshipModal';
import { ProposalsInbox } from './ProposalsInbox';
import { ConfirmedPartnersTable } from './ConfirmedPartnersTable';
import { EndorsementsManager } from './EndorsementsManager';

interface RelationshipsPageProps {
  companyId: string;
}

export const RelationshipsPage: React.FC<RelationshipsPageProps> = ({ companyId }) => {
  const [tab, setTab] = useState<'partners' | 'proposals' | 'endorsements'>('partners');
  const [partners, setPartners] = useState<Relationship[]>([]);
  const [proposals, setProposals] = useState<Relationship[]>([]);
  const [endorsements, setEndorsements] = useState<Endorsement[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadData = async () => {
    if (!companyId) return;
    try {
      const [proposalsData, summaryData, endsData] = await Promise.all([
        apiClient.getRelationshipProposals(companyId).catch(() => []),
        apiClient.getPublicRelationships(companyId).catch(() => null),
        apiClient.getCompanyEndorsements(companyId).catch(() => []),
      ]);
      setProposals(proposalsData || []);
      const allPartners =
        summaryData && 'suppliers' in summaryData
          ? [
              ...(summaryData.suppliers || []),
              ...(summaryData.clients || []),
              ...(summaryData.distributors || []),
              ...(summaryData.partners || []),
              ...(summaryData.contractors || []),
            ]
          : [];
      setPartners(allPartners);
      setEndorsements(endsData || []);
    } catch {
      // Error handling
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [companyId]);

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white mb-1">Business Relationships & Network</h1>
          <p className="text-xs text-gray-400">
            Build your verified commercial graph with authenticated suppliers, clients, and partners.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 transition-all shadow-sm self-start md:self-auto min-h-[44px]"
        >
          + Propose Relationship
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#2D2D2D] mb-6 text-xs">
        <button
          type="button"
          onClick={() => setTab('partners')}
          className={`pb-3 px-3 font-semibold transition-all border-b-2 min-h-[44px] ${
            tab === 'partners'
              ? 'border-[#F37021] text-[#F37021]'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Confirmed Partners ({partners.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('proposals')}
          className={`pb-3 px-3 font-semibold transition-all border-b-2 min-h-[44px] ${
            tab === 'proposals'
              ? 'border-[#F37021] text-[#F37021]'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Inbound Proposals ({proposals.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('endorsements')}
          className={`pb-3 px-3 font-semibold transition-all border-b-2 min-h-[44px] ${
            tab === 'endorsements'
              ? 'border-[#F37021] text-[#F37021]'
              : 'border-transparent text-gray-400 hover:text-gray-200'
          }`}
        >
          Endorsements ({endorsements.length})
        </button>
      </div>

      {/* Tab Panels */}
      {loading ? (
        <div className="p-8 text-center text-xs text-gray-400">Loading relationships...</div>
      ) : tab === 'partners' ? (
        <ConfirmedPartnersTable
          orgId={companyId}
          partners={partners}
          onPartnersUpdated={loadData}
        />
      ) : tab === 'proposals' ? (
        <ProposalsInbox
          orgId={companyId}
          proposals={proposals}
          onProposalProcessed={loadData}
        />
      ) : (
        <EndorsementsManager
          orgId={companyId}
          endorsements={endorsements}
          onEndorsementProcessed={loadData}
        />
      )}

      {/* Proposal Modal */}
      <ProposeRelationshipModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        orgId={companyId}
        onProposed={loadData}
      />
    </div>
  );
};
