'use client';

import React, { useState } from 'react';
import { detectContactInfo } from '@onebridge/shared/browser';
import { apiClient } from '../../api-client';

interface PostRequirementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequirementCreated: () => void;
  companyId?: string;
}

const CATEGORIES = [
  'Raw Materials & Chemicals',
  'Industrial Machinery & Tools',
  'Packaging & Printing',
  'Logistics & Warehousing',
  'Electrical & Electronics',
  'Building & Construction',
  'Textiles & Apparel',
  'IT & Professional Services',
];

export const PostRequirementModal: React.FC<PostRequirementModalProps> = ({
  isOpen,
  onClose,
  onRequirementCreated,
  companyId,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [deliveryCity, setDeliveryCity] = useState('');
  const [neededByDate, setNeededByDate] = useState('');
  const [budgetMin, setBudgetMin] = useState<number | undefined>(undefined);
  const [budgetMax, setBudgetMax] = useState<number | undefined>(undefined);
  const [hideFromSuppliers, setHideFromSuppliers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const descCheck = detectContactInfo(description);
  const titleCheck = detectContactInfo(title);
  const hasContactInfo = descCheck.hasContactInfo || titleCheck.hasContactInfo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !deliveryCity.trim() || hasContactInfo) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const budgetRange =
        budgetMin || budgetMax
          ? {
              minPaise: budgetMin ? Math.round(budgetMin * 100) : undefined,
              maxPaise: budgetMax ? Math.round(budgetMax * 100) : undefined,
              currency: 'INR',
              hideFromSuppliers,
            }
          : undefined;

      await apiClient.createRequirement(
        {
          title: title.trim(),
          description: description.trim(),
          industry: category,
          deliveryCity: deliveryCity.trim(),
          neededBy: neededByDate ? new Date(neededByDate).toISOString() : undefined,
          budgetRange,
        },
        companyId
      );

      onRequirementCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to post buyer requirement');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl text-white">
        <h2 className="text-base font-bold text-white mb-1">Post a Buyer Requirement (RFQ)</h2>
        <p className="text-xs text-gray-400 mb-4">
          Matched verified suppliers across India will receive your requirement and submit quotes.
        </p>

        {error && (
          <div className="p-3 mb-4 bg-red-950/60 border border-red-800 text-red-300 rounded-lg text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-gray-300 mb-1 font-semibold">Requirement Title *</label>
            <input
              type="text"
              required
              aria-label="Requirement Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 500 MT of TMT 550D Steel Rebars"
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
            />
          </div>

          <div>
            <label className="block text-gray-300 mb-1 font-semibold">Industry Category *</label>
            <select
              aria-label="Industry Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-gray-300 mb-1 font-semibold">Delivery City & State *</label>
            <input
              type="text"
              required
              aria-label="Delivery City"
              value={deliveryCity}
              onChange={(e) => setDeliveryCity(e.target.value)}
              placeholder="e.g. Hyderabad, Telangana"
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
            />
          </div>

          <div>
            <label className="block text-gray-300 mb-1 font-semibold">Detailed Specifications *</label>
            <textarea
              required
              rows={4}
              aria-label="Detailed Specifications"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Specify technical grades, delivery timeline, payment terms... (Direct phone or email barred)"
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
            />
            {hasContactInfo && (
              <p role="alert" className="text-[11px] text-[#F37021] mt-1 font-semibold">
                Direct contact info detected. Use chat or request a call instead.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-300 mb-1 font-semibold">Target Delivery Date</label>
              <input
                type="date"
                aria-label="Target Delivery Date"
                value={neededByDate}
                onChange={(e) => setNeededByDate(e.target.value)}
                className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
              />
            </div>
            <div>
              <label className="block text-gray-300 mb-1 font-semibold">Est. Budget Range (₹)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  aria-label="Budget Min"
                  placeholder="Min ₹"
                  value={budgetMin || ''}
                  onChange={(e) => setBudgetMin(Number(e.target.value) || undefined)}
                  className="w-1/2 bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-600"
                />
                <input
                  type="number"
                  aria-label="Budget Max"
                  placeholder="Max ₹"
                  value={budgetMax || ''}
                  onChange={(e) => setBudgetMax(Number(e.target.value) || undefined)}
                  className="w-1/2 bg-[#121212] border border-[#333333] rounded-lg p-2.5 text-xs text-gray-100 placeholder-gray-600"
                />
              </div>
            </div>
          </div>

          <div className="pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                aria-label="Hide budget from suppliers"
                checked={hideFromSuppliers}
                onChange={(e) => setHideFromSuppliers(e.target.checked)}
                className="rounded accent-[#F37021]"
              />
              <span className="text-gray-300 text-xs">
                Hide budget range from suppliers (encourage competitive bidding)
              </span>
            </label>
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
              disabled={isSubmitting || !title.trim() || !description.trim() || hasContactInfo}
              className="px-5 py-2 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-xs hover:brightness-105 disabled:opacity-50 min-h-[44px]"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Requirement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
