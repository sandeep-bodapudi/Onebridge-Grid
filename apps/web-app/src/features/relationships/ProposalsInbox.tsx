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
      <div className="p-8 text-center bg-surface border border-line rounded-xl text-muted">
        <p className="text-sm font-semibold text-muted mb-1">No pending relationship proposals</p>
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
            className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-surface border border-line gap-4"
          >
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-semibold text-sm text-muted">{partnerName}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-selected text-muted uppercase">
                  {item.type.replace('_', ' ')}
                </span>
              </div>
              {item.productsOrServices && (
                <p className="text-xs text-muted mb-1">{item.productsOrServices}</p>
              )}
              <span className="text-[11px] text-muted">
                Proposed on {new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={processingId === item.id}
                onClick={() => handleConfirm(item.id)}
                className="px-4 py-2 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 disabled:opacity-50 min-h-[44px]"
              >
                {processingId === item.id ? 'Confirming...' : 'Confirm'}
              </button>
              <button
                type="button"
                disabled={processingId === item.id}
                onClick={() => handleDecline(item.id)}
                className="px-4 py-2 rounded-lg bg-selected text-status-lost-text hover:bg-selected font-medium text-xs disabled:opacity-50 min-h-[44px]"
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
