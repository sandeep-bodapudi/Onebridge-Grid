'use client';

import React, { useState } from 'react';
import type { Post } from '@onebridge/api-contracts';
import { detectContactInfo } from '@onebridge/shared/browser';
import { apiClient } from '../../api-client';

export interface RepostModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: Post;
  onSuccess?: (reposted: Post) => void;
  actAsCompany?: string;
}

export const RepostModal: React.FC<RepostModalProps> = ({
  isOpen,
  onClose,
  post,
  onSuccess,
  actAsCompany,
}) => {
  const [tab, setTab] = useState<'instant' | 'quote'>('instant');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const contactCheck = tab === 'quote' ? detectContactInfo(comment) : { hasContactInfo: false };
  const hasContactInfo = contactCheck.hasContactInfo;

  const handleInstantRepost = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const reposted = await apiClient.repostPost(post.id, undefined, actAsCompany);
      onSuccess?.(reposted);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to repost');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuoteRepost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim() || hasContactInfo || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const reposted = await apiClient.repostPost(post.id, comment.trim(), actAsCompany);
      onSuccess?.(reposted);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to quote post');
    } finally {
      setIsSubmitting(false);
    }
  };

  const originalAuthor = post.authorName || 'Verified Member';
  const originalHandle = post.authorHandle ? `@${post.authorHandle}` : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="repost-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm"
    >
      <div className="bg-surface border border-line rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden text-ink animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h3 id="repost-modal-title" className="text-base font-bold text-muted flex items-center gap-2">
            Repost to Network
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-selected transition-colors"
          >
            
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-line bg-surface">
          <button
            type="button"
            onClick={() => setTab('instant')}
            className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-all min-h-[44px] ${
              tab === 'instant'
                ? 'border-line text-ink bg-surface'
                : 'border-transparent text-muted hover:text-muted'
            }`}
          >
            Instant Repost
          </button>
          <button
            type="button"
            onClick={() => setTab('quote')}
            className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-all min-h-[44px] ${
              tab === 'quote'
                ? 'border-line text-ink bg-surface'
                : 'border-transparent text-muted hover:text-muted'
            }`}
          >
            Quote Post
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4">
          {tab === 'instant' ? (
            <div className="space-y-4">
              <p className="text-xs text-muted leading-relaxed">
                Instantly distribute this post to your business followers and verified network partners with your official endorsement.
              </p>
              {/* Preview of Original Card */}
              <div className="p-3.5 rounded-xl bg-surface border border-line">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-8 h-8 rounded-full bg-selected border border-line flex items-center justify-center font-bold text-xs text-ink">
                    {originalAuthor.charAt(0)}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted">{originalAuthor}</p>
                    <p className="text-[10px] text-muted">{originalHandle}</p>
                  </div>
                </div>
                <p className="text-xs text-muted line-clamp-3 leading-relaxed">{post.text}</p>
              </div>

              {error && <p className="text-xs text-status-lost-text">{error}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg bg-selected text-muted text-xs font-medium hover:bg-selected min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleInstantRepost}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 disabled:opacity-50 min-h-[44px] transition-all"
                >
                  {isSubmitting ? 'Reposting...' : 'Confirm Repost'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleQuoteRepost} className="space-y-3">
              <div>
                <label htmlFor="quote-comment-input" className="block text-xs font-medium text-muted mb-1.5">
                  Your Commentary & Thoughts
                </label>
                <textarea
                  id="quote-comment-input"
                  aria-label="Quote commentary"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add your thoughts or market perspective (no direct contact info)..."
                  rows={3}
                  className="w-full bg-surface border border-line rounded-lg p-3 text-xs text-muted placeholder:text-muted focus:outline-none focus:border-line"
                />
              </div>

              {/* Contact info warning banner */}
              {hasContactInfo && (
                <div
                  role="alert"
                  className="p-3 bg-selected border border-line text-ink rounded-lg text-xs font-medium flex items-center gap-2"
                >
                  <span className="font-bold">Notice:</span>
                  Direct contact info detected. Direct phone numbers or emails are not permitted.
                </div>
              )}

              {/* Preview of Quoted Card */}
              <div className="p-3 rounded-xl bg-surface border border-line text-xs">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-semibold text-muted">{originalAuthor}</span>
                  <span className="text-[10px] text-muted">{originalHandle}</span>
                </div>
                <p className="text-muted line-clamp-2 leading-relaxed">{post.text}</p>
              </div>

              {error && <p className="text-xs text-status-lost-text">{error}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg bg-selected text-muted text-xs font-medium hover:bg-selected min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!comment.trim() || hasContactInfo || isSubmitting}
                  className="px-5 py-2.5 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] transition-all"
                >
                  {isSubmitting ? 'Posting Quote...' : 'Quote & Repost'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
