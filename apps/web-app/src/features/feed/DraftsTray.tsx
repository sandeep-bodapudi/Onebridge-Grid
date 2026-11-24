'use client';

import React, { useEffect, useState } from 'react';
import type { PostDraft } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface DraftsTrayProps {
  onSelectDraft: (draft: PostDraft) => void;
  companyId?: string;
}

export const DraftsTray: React.FC<DraftsTrayProps> = ({ onSelectDraft }) => {
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    apiClient
      .getPostDrafts()
      .then((data) => {
        if (mounted) setDrafts(data || []);
      })
      .catch(() => {
        if (mounted) setDrafts([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading || drafts.length === 0) return null;

  return (
    <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-4 mb-6 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F37021]">
          Suggested Activity Drafts
        </h3>
        <span className="text-[11px] text-gray-400">{drafts.length} available</span>
      </div>
      <div className="space-y-2">
        {drafts.map((draft) => (
          <div
            key={draft.id}
            className="flex items-center justify-between p-3 rounded-lg bg-[#222222] border border-[#2E2E2E] hover:border-[#3E3E3E] transition-colors"
          >
            <div className="mr-3 overflow-hidden">
              <span className="inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#2D2D2D] text-gray-300 mr-2">
                {draft.suggestedType}
              </span>
              <p className="text-xs text-gray-200 line-clamp-1">{draft.suggestedText}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectDraft(draft)}
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#2B2B2B] text-gray-200 hover:bg-[#F37021] hover:text-[#1B2A4A] transition-colors shrink-0 min-h-[36px]"
            >
              Review & Publish
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
