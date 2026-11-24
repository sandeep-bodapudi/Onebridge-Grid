'use client';

import React, { useEffect, useState } from 'react';
import type { Post, PostDraft } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';
import { DraftsTray } from './DraftsTray';

interface FeedPageProps {
  companyId?: string;
}

export const FeedPage: React.FC<FeedPageProps> = ({ companyId }) => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [composerDefaultText, setComposerDefaultText] = useState('');
  const [composerDefaultType, setComposerDefaultType] = useState<Post['type']>('update');

  const fetchFeed = async (nextCursor?: string) => {
    try {
      const page = await apiClient.getFeed(nextCursor, 20);
      if (nextCursor) {
        setPosts((prev) => [...prev, ...(page.items || [])]);
      } else {
        setPosts(page.items || []);
      }
      setCursor(page.nextCursor);
      setHasMore(Boolean(page.nextCursor));
    } catch {
      // Feed error handling
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, [companyId]);

  const handleSelectDraft = (draft: PostDraft) => {
    setComposerDefaultText(draft.suggestedText);
    setComposerDefaultType(draft.suggestedType);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-2xl mx-auto py-6 px-4">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white mb-1">Business Feed</h1>
        <p className="text-xs text-gray-400">
          Discover verified company updates, products, milestones, and hiring notices across the network.
        </p>
      </div>

      {/* Suggested activity drafts */}
      <DraftsTray onSelectDraft={handleSelectDraft} companyId={companyId} />

      {/* Post Composer */}
      <PostComposer
        key={`${composerDefaultText}-${composerDefaultType}`}
        companyId={companyId}
        defaultText={composerDefaultText}
        defaultType={composerDefaultType}
        onPostCreated={() => {
          setComposerDefaultText('');
          fetchFeed();
        }}
      />

      {/* Posts stream */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-6 animate-pulse">
              <div className="flex gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-[#2A2A2A]" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-[#2A2A2A] rounded w-1/3" />
                  <div className="h-3 bg-[#2A2A2A] rounded w-1/4" />
                </div>
              </div>
              <div className="space-y-2 mb-4">
                <div className="h-4 bg-[#2A2A2A] rounded w-full" />
                <div className="h-4 bg-[#2A2A2A] rounded w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-10 text-center text-gray-400">
          <p className="text-base font-semibold text-gray-200 mb-1">No updates yet</p>
          <p className="text-xs mb-4">
            Follow businesses in your industry or share your own announcement to start building your network presence.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}

          {hasMore && (
            <div className="pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setLoadingMore(true);
                  fetchFeed(cursor);
                }}
                disabled={loadingMore}
                className="px-6 py-2.5 rounded-lg bg-[#262626] text-gray-200 text-xs font-semibold hover:bg-[#333333] transition-colors min-h-[44px]"
              >
                {loadingMore ? 'Loading updates...' : 'Load more updates'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
