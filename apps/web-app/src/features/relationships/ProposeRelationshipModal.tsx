'use client';

import React, { useState } from 'react';
import type { RelationshipInput } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface ProposeRelationshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  onProposed: () => void;
}

const RELATIONSHIP_TYPES: Array<{ value: RelationshipInput['type']; label: string; description: string }> = [
  { value: 'supplier_of', label: 'Supplier Of', description: 'We supply goods or materials to this company' },
  { value: 'client_of', label: 'Client Of', description: 'We purchase goods or services from this company' },
  { value: 'distributor_of', label: 'Distributor Of', description: 'We distribute or resell products for this company' },
  { value: 'partner', label: 'Strategic Partner', description: 'Bilateral commercial or operational partnership' },
  { value: 'contractor_for', label: 'Contractor For', description: 'We provide specialized contracting services' },
];

export const ProposeRelationshipModal: React.FC<ProposeRelationshipModalProps> = ({
  isOpen,
  onClose,
  orgId,
  onProposed,
}) => {
  const [toTenantId, setToTenantId] = useState('');
  const [type, setType] = useState<RelationshipInput['type']>('supplier_of');
  const [productsOrServices, setProductsOrServices] = useState('');
  const [sinceYear, setSinceYear] = useState<number>(new Date().getFullYear());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toTenantId.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await apiClient.proposeRelationship(orgId, {
        toTenantId: toTenantId.trim(),
        type,
        productsOrServices: productsOrServices.trim() || undefined,
        sinceYear: sinceYear || undefined,
      });
      onProposed();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to propose business relationship');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-2xl p-6 max-w-md w-full shadow-2xl text-white">
        <h2 className="text-base font-bold text-white mb-1">Propose Business Relationship</h2>
        <p className="text-xs text-gray-400 mb-4">
          Verified business relationships appear on both company profiles upon mutual bilateral confirmation.
        </p>

        {error && (
          <div className="p-3 mb-4 bg-red-950/60 border border-red-800 text-red-300 rounded-lg text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-gray-300 mb-1 font-semibold">
              Partner Organization ID *
            </label>
            <input
              type="text"
              required
              aria-label="Partner Organization ID"
              value={toTenantId}
              onChange={(e) => setToTenantId(e.target.value)}
              placeholder="e.g. org_bharat_steel"
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
            />
          </div>

          <div>
            <label className="block text-gray-300 mb-1 font-semibold">Relationship Type *</label>
            <select
              aria-label="Relationship Type"
              value={type}
              onChange={(e) => setType(e.target.value as RelationshipInput['type'])}
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
            >
              {RELATIONSHIP_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label} ({t.description})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-300 mb-1 font-semibold">Partner Since (Year)</label>
              <input
                type="number"
                aria-label="Since Year"
                value={sinceYear}
                onChange={(e) => setSinceYear(Number(e.target.value))}
                className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
              />
            </div>
            <div>
              <label className="block text-gray-300 mb-1 font-semibold">Products / Services</label>
              <input
                type="text"
                aria-label="Products or Services"
                value={productsOrServices}
                onChange={(e) => setProductsOrServices(e.target.value)}
                placeholder="e.g. Precision CNC parts"
                className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#2D2D2D]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#262626] text-gray-300 hover:bg-[#333333] font-medium text-xs min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !toTenantId.trim()}
              className="px-5 py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 disabled:opacity-50 min-h-[44px]"
            >
              {isSubmitting ? 'Sending Proposal...' : 'Send Proposal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
