'use client';

import React, { useState } from 'react';
import type { Relationship } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface ProposalsInboxProps {
  orgId: string;
  proposals: Relationship[];
  onProposalProcessed: () => void;
}

export const ProposalsInbox: React.FC<ProposalsInboxProps> = ({
  orgId,
  proposals,
  onProposalProcessed,
}) => {
  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleConfirm = async (relId: string) => {
    setProcessingId(relId);
    try {
      await apiClient.confirmRelationship(orgId, relId);
      onProposalProcessed();
    } catch {
      // error handled
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (relId: string) => {
    setProcessingId(relId);
    try {
      await apiClient.declineRelationship(orgId, relId);
      onProposalProcessed();
    } catch {
      // error handled
    } finally {
      setProcessingId(null);
    }
  };

  if (proposals.length === 0) {
    return (
      <div className="p-8 text-center bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-400">
        <p className="text-sm font-semibold text-gray-300 mb-1">No pending relationship proposals</p>
        <p className="text-xs">
          When commercial partners propose a relationship with your business, they will appear here for confirmation.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {proposals.map((item) => {
        const partnerName = item.fromTenantId === orgId ? item.toCompanyName : item.fromCompanyName;

        return (
          <div
            key={item.id}
            className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-[#1A1A1A] border border-[#2D2D2D] gap-4"
          >
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-semibold text-sm text-gray-100">{partnerName}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#262626] text-gray-300 uppercase">
                  {item.type.replace('_', ' ')}
                </span>
              </div>
              {item.productsOrServices && (
                <p className="text-xs text-gray-400 mb-1">{item.productsOrServices}</p>
              )}
              <span className="text-[11px] text-gray-500">
                Proposed on {new Date(item.createdAt).toLocaleDateString()}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={processingId === item.id}
                onClick={() => handleConfirm(item.id)}
                className="px-4 py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 disabled:opacity-50 min-h-[44px]"
              >
                {processingId === item.id ? 'Confirming...' : 'Confirm'}
              </button>
              <button
                type="button"
                disabled={processingId === item.id}
                onClick={() => handleDecline(item.id)}
                className="px-4 py-2 rounded-lg bg-[#262626] text-rose-300 hover:bg-[#333333] font-medium text-xs disabled:opacity-50 min-h-[44px]"
              >
                Decline
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
