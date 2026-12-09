'use client';

import React, { useState } from 'react';
import type { Post, ReactionInput } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { CommentsDrawer } from './CommentsDrawer';
import { PollCard } from './PollCard';
import { DocumentCarousel } from './DocumentCarousel';
import { RepostModal } from './RepostModal';

export interface PostCardProps {
  post: Post;
  onPostUpdated?: (updated: Post) => void;
  onRepostSuccess?: (reposted: Post) => void;
}

type ReactionType = ReactionInput['kind'];

const REACTION_CONFIG: Array<{ type: ReactionType; icon: string; label: string }> = [
  { type: 'like', icon: '', label: 'Like' },
  { type: 'insightful', icon: '', label: 'Insightful' },
  { type: 'celebrate', icon: '', label: 'Celebrate' },
];

export const PostCard: React.FC<PostCardProps> = ({ post, onPostUpdated, onRepostSuccess }) => {
  const [reactions, setReactions] = useState<Record<ReactionType, number>>({
    like: post.reactionCounts?.like || 0,
    celebrate: post.reactionCounts?.celebrate || 0,
    insightful: post.reactionCounts?.insightful || 0,
  });
  const [userReaction, setUserReaction] = useState<ReactionType | null>(
    post.userReaction ?? null
  );
  const [showComments, setShowComments] = useState(false);
  const [showRepostModal, setShowRepostModal] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const [repostCount, setRepostCount] = useState<number>(post.repostCount || 0);

  const handleReact = async (kind: ReactionType) => {
    if (isReacting) return;
    setIsReacting(true);

    const isCurrent = userReaction === kind;
    const nextReaction = isCurrent ? null : kind;

    // Optimistic counts update
    setReactions((prev) => {
      const updated = { ...prev };
      if (userReaction && updated[userReaction] !== undefined) {
        updated[userReaction] = Math.max(0, updated[userReaction] - 1);
      }
      if (nextReaction) {
        updated[nextReaction] = (updated[nextReaction] || 0) + 1;
      }
      return updated;
    });
    setUserReaction(nextReaction);

    try {
      await apiClient.addReaction(post.id, kind);
    } catch {
      // Revert if API failed
      setReactions({
        like: post.reactionCounts?.like || 0,
        celebrate: post.reactionCounts?.celebrate || 0,
        insightful: post.reactionCounts?.insightful || 0,
      });
      setUserReaction(post.userReaction ?? null);
    } finally {
      setIsReacting(false);
    }
  };

  const handleRepostComplete = (newPost: Post) => {
    setRepostCount((c) => c + 1);
    onRepostSuccess?.(newPost);
  };

  const authorName = post.authorName || 'Verified Member';
  const authorHandle = post.authorHandle ? `@${post.authorHandle}` : '';
  const isRepost = Boolean(post.repostOfPostId);
  const isQuote = post.repostType === 'quote' || Boolean(post.repostComment);

  const getCtaIcon = (type?: string) => {
    switch (type) {
      case 'request_quote':
        return '';
      case 'book_call':
        return '';
      case 'view_catalogue':
        return '';
      case 'enquire':
      default:
        return '';
    }
  };

  return (
    <article
      data-testid={`post-card-${post.id}`}
      className="bg-surface border border-line rounded-xl p-5 mb-4 shadow-sm text-ink transition-all hover:border-line"
    >
      {/* Repost Attribution Header */}
      {isRepost && (
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-line text-xs text-muted">
          
          <span className="font-medium text-muted">
            <span className="text-muted font-semibold">{authorName}</span> reposted this
          </span>
        </div>
      )}

      {/* Quote commentary if this is a quote-repost */}
      {isQuote && post.repostComment && (
        <p className="text-sm text-muted font-medium mb-3 whitespace-pre-wrap leading-relaxed">
          {post.repostComment}
        </p>
      )}

      {/* Author Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          {post.authorAvatarUrl ? (
            <img
              src={post.authorAvatarUrl}
              alt={authorName}
              className="w-10 h-10 rounded-full object-cover border border-line bg-selected"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-selected border border-line flex items-center justify-center font-bold text-sm text-ink">
              {authorName.charAt(0)}
            </div>
          )}
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-sm text-muted">{authorName}</span>
              {post.isVerifiedAuthor && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-action/30 text-ink border border-line/60">
                  Verified
                </span>
              )}
            </div>
            <span className="text-xs text-muted">
              {authorHandle} • {new Date(post.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-selected text-muted uppercase tracking-wider border border-line">
          {post.type}
        </span>
      </div>

      {/* Primary Post Text (unless pure quote where originalPost is embedded) */}
      {(!isQuote || !post.originalPost) && (
        <p className="text-sm text-muted mb-4 whitespace-pre-wrap leading-relaxed">
          {post.text}
        </p>
      )}

      {/* Embedded Quoted Post */}
      {post.repostOfPostId && post.originalPost && (
        <div className="p-4 rounded-xl bg-surface border border-line mb-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded-full bg-selected border border-line flex items-center justify-center font-bold text-xs text-ink">
              {(post.originalPost.authorName || 'B').charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-muted">
                  {post.originalPost.authorName || 'Verified Member'}
                </span>
                {post.originalPost.isVerifiedAuthor && <span className="text-xs font-semibold">Verified</span>}
              </div>
              <span className="text-[10px] text-muted">
                {post.originalPost.authorHandle ? `@${post.originalPost.authorHandle}` : ''}
              </span>
            </div>
          </div>
          <p className="text-xs text-muted whitespace-pre-wrap leading-relaxed">
            {post.originalPost.text}
          </p>
        </div>
      )}

      {/* Interactive Poll */}
      {post.poll && (
        <PollCard
          postId={post.id}
          poll={post.poll}
          onVoted={(updated) => onPostUpdated?.(updated)}
        />
      )}

      {/* Document Slide Deck Carousel */}
      {post.documentUrl && (
        <DocumentCarousel
          documentUrl={post.documentUrl}
          title={`${authorName} — Product & Specification Dossier`}
        />
      )}

      {/* Media Gallery */}
      {post.mediaUrls && post.mediaUrls.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg overflow-hidden">
          {post.mediaUrls.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt="Post attachment"
              className="w-full h-48 object-cover rounded bg-page"
            />
          ))}
        </div>
      )}

      {/* Video Embed */}
      {post.videoUrl && (
        <div className="mb-4 aspect-video rounded-lg overflow-hidden bg-page">
          {post.videoUrl.includes('youtube.com') || post.videoUrl.includes('youtu.be') ? (
            <iframe
              src={post.videoUrl.replace('watch?v=', 'embed/')}
              title="Post video"
              className="w-full h-full border-0"
              allowFullScreen
            />
          ) : (
            <video src={post.videoUrl} controls className="w-full h-full" />
          )}
        </div>
      )}

      {/* Actionable CTA Button */}
      {post.actionCta && (
        <div className="my-3 pt-2">
          <a
            href={post.actionCta.targetUrl || `/network/inquiry?postId=${post.id}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-action text-ink font-bold text-xs hover:brightness-105 shadow-sm transition-all min-h-[44px] w-full sm:w-auto"
          >
            <span>{getCtaIcon(post.actionCta.type)}</span>
            <span>{post.actionCta.label || 'Enquire Now'}</span>
          </a>
        </div>
      )}

      {/* Reactions, Repost, and Comments Action Bar */}
      <div className="flex items-center justify-between pt-3 border-t border-line text-xs flex-wrap gap-2">
        {/* Reactions List */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {REACTION_CONFIG.map(({ type, icon, label }) => {
            const count = reactions[type] || 0;
            const isSelected = userReaction === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleReact(type)}
                aria-label={`${label} ${count}`}
                className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors min-h-[44px] ${
                  isSelected
                    ? 'bg-action/20 text-ink font-bold border border-line/40'
                    : 'text-muted hover:bg-selected hover:text-muted'
                }`}
              >
                <span>{icon}</span>
                <span>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Repost & Comments Toggles */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRepostModal(true)}
            aria-label={`Repost post. Currently ${repostCount} reposts`}
            className="px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-muted hover:bg-selected hover:text-muted transition-colors min-h-[44px]"
          >
            
            <span>{repostCount} Repost{repostCount === 1 ? '' : 's'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            aria-label={`Toggle comments drawer. Currently ${post.commentCount || 0} comments`}
            className="px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-muted hover:bg-selected hover:text-muted transition-colors min-h-[44px]"
          >
            
            <span>{post.commentCount || 0} Comments</span>
          </button>
        </div>
      </div>

      {/* Comments Drawer */}
      <CommentsDrawer
        postId={post.id}
        isOpen={showComments}
        onClose={() => setShowComments(false)}
      />

      {/* Repost Modal */}
      <RepostModal
        isOpen={showRepostModal}
        onClose={() => setShowRepostModal(false)}
        post={post}
        onSuccess={handleRepostComplete}
      />
    </article>
  );
};
