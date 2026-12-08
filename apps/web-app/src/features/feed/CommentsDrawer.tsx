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
    <div className="mt-4 pt-4 border-t border-[#2D2D2D]">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-semibold text-gray-300">Comments ({comments.length})</h4>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-gray-500 hover:text-gray-300"
        >
          Close
        </button>
      </div>

      {/* Existing comments list */}
      <div className="space-y-3 mb-4 max-h-60 overflow-y-auto">
        {comments.length === 0 ? (
          <p className="text-xs text-gray-500 italic">No comments yet. Be the first to reply.</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="p-2.5 rounded-lg bg-[#141414] border border-[#262626]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-200">
                  {c.authorName || 'Business Contact'}
                </span>
                <span className="text-[10px] text-gray-500">
                  {new Date(c.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-xs text-gray-300">{c.text}</p>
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
          className="w-full bg-[#121212] border border-[#333333] rounded-lg px-3 py-2 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
        />

        {hasContactInfo && (
          <p role="alert" className="text-[11px] text-[#F37021]">
            Direct contact info detected. Use chat or request a call instead.
          </p>
        )}

        {error && <p className="text-[11px] text-red-400">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newComment.trim() || hasContactInfo || isSubmitting}
            className="px-3 py-1.5 rounded-lg bg-[#F37021] text-[#1B2A4A] font-semibold text-xs hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed min-h-[36px]"
          >
            {isSubmitting ? 'Posting...' : 'Comment'}
          </button>
        </div>
      </form>
    </div>
  );
};
