'use client';

import React, { useState } from 'react';
import type { Endorsement } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface EndorsementsManagerProps {
  orgId: string;
  endorsements: Endorsement[];
  onEndorsementProcessed: () => void;
}

export const EndorsementsManager: React.FC<EndorsementsManagerProps> = ({
  orgId,
  endorsements,
  onEndorsementProcessed,
}) => {
  const [relationshipId, setRelationshipId] = useState('');
  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApprove = async (endId: string) => {
    try {
      await apiClient.approveEndorsement(orgId, endId);
      onEndorsementProcessed();
    } catch {
      // error handled
    }
  };

  const handleHide = async (endId: string) => {
    try {
      await apiClient.hideEndorsement(orgId, endId, 'hidden');
      onEndorsementProcessed();
    } catch {
      // error handled
    }
  };

  const handleWrite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relationshipId.trim() || !text.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.createEndorsement(orgId, {
        relationshipId: relationshipId.trim(),
        text: text.trim(),
      });
      setRelationshipId('');
      setText('');
      onEndorsementProcessed();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit endorsement');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Write endorsement box */}
      <div className="bg-surface border border-line rounded-xl p-5 shadow-sm text-ink">
        <h3 className="text-sm font-semibold mb-2">Write a Partner Endorsement</h3>
        <p className="text-xs text-muted mb-4">
          Endorsements highlight commercial reliability and delivery capabilities without star ratings.
        </p>

        {error && <p className="text-xs text-status-lost-text mb-3">{error}</p>}

        <form onSubmit={handleWrite} className="space-y-3 text-xs">
          <div>
            <label className="block text-muted mb-1 font-semibold">Confirmed Relationship ID *</label>
            <input
              type="text"
              required
              aria-label="Confirmed Relationship ID"
              value={relationshipId}
              onChange={(e) => setRelationshipId(e.target.value)}
              placeholder="e.g. rel_12345"
              className="w-full bg-surface border border-line rounded-lg p-2.5 text-xs text-muted"
            />
          </div>
          <div>
            <label className="block text-muted mb-1 font-semibold">Endorsement Statement *</label>
            <textarea
              required
              rows={3}
              aria-label="Endorsement Statement"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Describe product quality, on-time delivery, or operational professionalism..."
              className="w-full bg-surface border border-line rounded-lg p-2.5 text-xs text-muted"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || !relationshipId.trim() || !text.trim()}
              className="px-5 py-2.5 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 disabled:opacity-50 min-h-[44px]"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Endorsement'}
            </button>
          </div>
        </form>
      </div>

      {/* Endorsements list */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-muted">Received Endorsements ({endorsements.length})</h3>
        {endorsements.length === 0 ? (
          <p className="text-xs text-muted italic p-4 bg-surface border border-line rounded-xl text-center">
            No endorsements received yet.
          </p>
        ) : (
          endorsements.map((end) => (
            <div
              key={end.id}
              className="p-4 rounded-xl bg-surface border border-line flex items-start justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-xs text-muted">{end.authorCompanyName}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      end.status === 'approved'
                        ? 'bg-status-won-bg text-status-won-text border border-line-strong'
                        : 'bg-status-lost-bg text-status-lost-text border border-line-strong'
                    }`}
                  >
                    {end.status}
                  </span>
                </div>
                <p className="text-xs text-muted italic mb-1">"{end.text}"</p>
                <span className="text-[10px] text-muted">
                  {new Date(end.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {end.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => handleApprove(end.id)}
                    className="px-3 py-1.5 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 min-h-[36px]"
                  >
                    Approve
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleHide(end.id)}
                  className="px-3 py-1.5 rounded-lg bg-selected text-status-lost-text hover:bg-selected font-medium text-xs min-h-[36px]"
                >
                  Hide
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
