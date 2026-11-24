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
      <div className="p-8 text-center bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-400">
        <p className="text-sm font-semibold text-gray-300 mb-1">No confirmed partners yet</p>
        <p className="text-xs">
          Propose relationships with your verified suppliers, distributors, and strategic clients.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-gray-300">
          <thead className="bg-[#141414] text-gray-400 uppercase tracking-wider font-semibold border-b border-[#2D2D2D]">
            <tr>
              <th className="py-3.5 px-4">Partner Entity</th>
              <th className="py-3.5 px-4">Relationship</th>
              <th className="py-3.5 px-4">Verification Badge</th>
              <th className="py-3.5 px-4">Visibility</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2D2D2D]">
            {partners.map((partner) => {
              const partnerName = partner.fromTenantId === orgId ? partner.toCompanyName : partner.fromCompanyName;
              const isSameOwner = partner.isRelatedCompany;
              const isKybVerified = partner.isVerified;

              return (
                <tr key={partner.id} className="hover:bg-[#222222] transition-colors">
                  <td className="py-3 px-4 font-semibold text-gray-100">
                    <div>{partnerName}</div>
                    {partner.productsOrServices && (
                      <div className="text-[11px] text-gray-500 font-normal">{partner.productsOrServices}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 capitalize">{partner.type.replace('_', ' ')}</td>
                  <td className="py-3 px-4">
                    {isSameOwner ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#262626] text-amber-300 border border-amber-600/40">
                        Related company
                      </span>
                    ) : isKybVerified ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#A04E08]/20 text-[#F37021] border border-[#A04E08]/50">
                        Verified relationship
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#262626] text-gray-300 border border-[#3E3E3E]">
                        Confirmed relationship
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      disabled={updatingId === partner.id}
                      onClick={() => handleTogglePrivacy(partner)}
                      className="px-2.5 py-1 rounded text-[11px] font-medium bg-[#262626] hover:bg-[#333333] transition-colors"
                    >
                      {partner.visibility === 'public' ? '🌐 Public' : '🔒 Private (Count Only)'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={updatingId === partner.id}
                      onClick={() => handleEnd(partner.id)}
                      className="text-xs text-rose-400 hover:text-rose-300 font-medium"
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
