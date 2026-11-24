'use client';

import React, { useState } from 'react';
import type { Post } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { CommentsDrawer } from './CommentsDrawer';

interface PostCardProps {
  post: Post;
  onPostUpdated?: (updated: Post) => void;
}

export const PostCard: React.FC<PostCardProps> = ({ post }) => {
  const [reactions, setReactions] = useState(
    post.reactionCounts || { like: 0, celebrate: 0, insightful: 0 }
  );
  const [userReaction, setUserReaction] = useState<'like' | 'celebrate' | 'insightful' | null>(null);
  const [showComments, setShowComments] = useState(false);
  const [isReacting, setIsReacting] = useState(false);

  const handleReact = async (kind: 'like' | 'celebrate' | 'insightful') => {
    if (isReacting) return;
    setIsReacting(true);
    try {
      await apiClient.addReaction(post.id, kind);
      setReactions((prev: Record<string, number>) => ({
        ...prev,
        [kind]: (prev[kind] || 0) + (userReaction === kind ? -1 : 1),
      }));
      setUserReaction((prev) => (prev === kind ? null : kind));
    } catch {
      // optimistic rollback if failed
    } finally {
      setIsReacting(false);
    }
  };

  const authorName = post.authorName || 'Verified Member';
  const authorHandle = post.authorHandle ? `@${post.authorHandle}` : '';

  return (
    <article className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-5 mb-4 shadow-sm text-white">
      {/* Author Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#2E2E2E] border border-[#3E3E3E] flex items-center justify-center font-bold text-sm text-[#F37021]">
            {authorName.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm text-gray-100">{authorName}</span>
              {post.isVerifiedAuthor && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#A04E08]/30 text-[#F37021] border border-[#A04E08]/60">
                  Verified
                </span>
              )}
            </div>
            <span className="text-xs text-gray-400">
              {authorHandle} • {new Date(post.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#262626] text-gray-300 uppercase tracking-wider">
          {post.type}
        </span>
      </div>

      {/* Post Text */}
      <p className="text-sm text-gray-200 mb-4 whitespace-pre-wrap leading-relaxed">{post.text}</p>

      {/* Media Gallery */}
      {post.mediaUrls && post.mediaUrls.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg overflow-hidden">
          {post.mediaUrls.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt="Post attachment"
              className="w-full h-48 object-cover rounded bg-[#111111]"
            />
          ))}
        </div>
      )}

      {/* Video Embed */}
      {post.videoUrl && (
        <div className="mb-4 aspect-video rounded-lg overflow-hidden bg-[#111111]">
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

      {/* Action / Reactions Bar */}
      <div className="flex items-center justify-between pt-3 border-t border-[#2D2D2D] text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleReact('like')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors min-h-[36px] ${
              userReaction === 'like'
                ? 'bg-[#F37021]/20 text-[#F37021] font-semibold'
                : 'text-gray-400 hover:bg-[#262626] hover:text-gray-200'
            }`}
          >
            <span>👍</span>
            <span>{reactions.like || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => handleReact('insightful')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors min-h-[36px] ${
              userReaction === 'insightful'
                ? 'bg-[#F37021]/20 text-[#F37021] font-semibold'
                : 'text-gray-400 hover:bg-[#262626] hover:text-gray-200'
            }`}
          >
            <span>💡</span>
            <span>{reactions.insightful || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => handleReact('celebrate')}
            className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors min-h-[36px] ${
              userReaction === 'celebrate'
                ? 'bg-[#F37021]/20 text-[#F37021] font-semibold'
                : 'text-gray-400 hover:bg-[#262626] hover:text-gray-200'
            }`}
          >
            <span>🎉</span>
            <span>{reactions.celebrate || 0}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowComments((prev) => !prev)}
          className="px-3 py-1.5 rounded-md text-gray-400 hover:bg-[#262626] hover:text-gray-200 transition-colors min-h-[36px]"
        >
          💬 {post.commentCount || 0} Comments
        </button>
      </div>

      {/* Comments Drawer */}
      <CommentsDrawer
        postId={post.id}
        isOpen={showComments}
        onClose={() => setShowComments(false)}
      />
    </article>
  );
};
