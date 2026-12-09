'use client';

import React, { useState } from 'react';
import type { Relationship } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface ConfirmedPartnersTableProps {
  orgId: string;
  partners: Relationship[];
  onPartnersUpdated: () => void;
}

export const ConfirmedPartnersTable: React.FC<ConfirmedPartnersTableProps> = ({
  orgId,
  partners,
  onPartnersUpdated,
}) => {
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const handleTogglePrivacy = async (partner: Relationship) => {
    setUpdatingId(partner.id);
    try {
      await apiClient.updateRelationship(orgId, partner.id, {
        visibility: partner.visibility === 'public' ? 'private' : 'public',
      });
      onPartnersUpdated();
    } catch {
      // error handled
    } finally {
      setUpdatingId(null);
    }
  };

  const handleEnd = async (relId: string) => {
    if (!window.confirm('Are you sure you want to end this business relationship?')) return;
    setUpdatingId(relId);
    try {
      await apiClient.endRelationship(orgId, relId);
      onPartnersUpdated();
    } catch {
      // error handled
    } finally {
      setUpdatingId(null);
    }
  };

  if (partners.length === 0) {
    return (
      <div className="p-8 text-center bg-surface border border-line rounded-xl text-muted">
        <p className="text-sm font-semibold text-muted mb-1">No confirmed partners yet</p>
        <p className="text-xs">
          Propose relationships with your verified suppliers, distributors, and strategic clients.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-muted">
          <thead className="bg-surface text-muted uppercase tracking-wider font-semibold border-b border-line">
            <tr>
              <th className="py-3.5 px-4">Partner Entity</th>
              <th className="py-3.5 px-4">Relationship</th>
              <th className="py-3.5 px-4">Verification Badge</th>
              <th className="py-3.5 px-4">Visibility</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-strong">
            {partners.map((partner) => {
              const partnerName = partner.fromTenantId === orgId ? partner.toCompanyName : partner.fromCompanyName;
              const isSameOwner = partner.isRelatedCompany;
              const isKybVerified = partner.isVerified;

              return (
                <tr key={partner.id} className="hover:bg-selected transition-colors">
                  <td className="py-3 px-4 font-semibold text-muted">
                    <div>{partnerName}</div>
                    {partner.productsOrServices && (
                      <div className="text-[11px] text-muted font-normal">{partner.productsOrServices}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 capitalize">{partner.type.replace('_', ' ')}</td>
                  <td className="py-3 px-4">
                    {isSameOwner ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-selected text-status-lost-text border border-line-strong">
                        Related company
                      </span>
                    ) : isKybVerified ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-action/20 text-ink border border-line/50">
                        Verified relationship
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-selected text-muted border border-line">
                        Confirmed relationship
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      disabled={updatingId === partner.id}
                      onClick={() => handleTogglePrivacy(partner)}
                      className="px-2.5 py-1 rounded text-[11px] font-medium bg-selected hover:bg-selected transition-colors"
                    >
                      {partner.visibility === 'public' ? '🌐 Public' : '🔒 Private (Count Only)'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={updatingId === partner.id}
                      onClick={() => handleEnd(partner.id)}
                      className="text-xs text-status-lost-text hover:text-status-lost-text font-medium"
                    >
                      End
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
