'use client';

import React, { useState } from 'react';
import type { PostComment } from '@onebridge/api-contracts';
import { detectContactInfo } from '@onebridge/shared/browser';
import { apiClient } from '../../api-client';

interface CommentsDrawerProps {
  postId: string;
  initialComments?: PostComment[];
  isOpen: boolean;
  onClose: () => void;
}

export const CommentsDrawer: React.FC<CommentsDrawerProps> = ({
  postId,
  initialComments = [],
  isOpen,
  onClose,
}) => {
  const [comments, setComments] = useState<PostComment[]>(initialComments);
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const contactCheck = detectContactInfo(newComment);
  const hasContactInfo = contactCheck.hasContactInfo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || hasContactInfo || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const added = await apiClient.addComment(postId, newComment.trim());
      setComments((prev) => [...prev, added]);
      setNewComment('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to post comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-line">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-semibold text-muted">Comments ({comments.length})</h4>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-muted hover:text-muted"
        >
          Close
        </button>
      </div>

      {/* Existing comments list */}
      <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
        {comments.length === 0 ? (
          <p className="text-xs text-muted italic">No comments yet. Be the first to reply.</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="p-2.5 rounded-lg bg-surface border border-line">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-muted">
                  {c.authorName || 'Business Contact'}
                </span>
                <span className="text-[10px] text-muted">
                  {new Date(c.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <p className="text-xs text-muted">{c.text}</p>
            </div>
          ))
        )}
      </div>

      {/* New comment form */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          type="text"
          aria-label="Add a comment"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment (no contact info)..."
          className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-xs text-muted placeholder:text-muted focus:outline-none focus:border-line"
        />

        {hasContactInfo && (
          <p role="alert" className="text-[11px] text-ink">
            Direct contact info detected. Use chat or request a call instead.
          </p>
        )}

        {error && <p className="text-[11px] text-status-lost-text">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newComment.trim() || hasContactInfo || isSubmitting}
            className="px-3 py-1.5 rounded-lg bg-action text-ink font-semibold text-xs hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed min-h-[36px]"
          >
            {isSubmitting ? 'Posting...' : 'Comment'}
          </button>
        </div>
      </form>
    </div>
  );
};
