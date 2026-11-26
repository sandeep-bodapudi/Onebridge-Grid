'use client';

import React, { useEffect, useState } from 'react';
import type { Post, PostDraft } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';
import { DraftsTray } from './DraftsTray';
import { LeftProfileRail } from './LeftProfileRail';
import { RightTrendingRail } from './RightTrendingRail';

interface FeedPageProps {
  companyId?: string;
}

type FeedTabKey = 'for_you' | 'following' | 'opportunities' | 'hubs';

const FEED_TABS: Array<{ key: FeedTabKey; label: string; icon: string }> = [
  { key: 'for_you', label: 'For You', icon: '✨' },
  { key: 'following', label: 'Following', icon: '👥' },
  { key: 'opportunities', label: 'Opportunities & RFQs', icon: '💼' },
  { key: 'hubs', label: 'Local Hub', icon: '📍' },
];

const MILESTONES_HIGHLIGHTS = [
  {
    id: 'm1',
    company: 'Tata Steel Tubes',
    type: 'KYB Verified',
    icon: '🛡️',
    border: 'border-emerald-500',
    avatar: 'TS',
  },
  {
    id: 'm2',
    company: 'Reliance Logistics',
    type: 'Catalogue Added',
    icon: '📦',
    border: 'border-[#F37021]',
    avatar: 'RL',
  },
  {
    id: 'm3',
    company: 'Mahindra Auto Parts',
    type: 'New Team Member',
    icon: '👔',
    border: 'border-blue-500',
    avatar: 'MA',
  },
  {
    id: 'm4',
    company: 'Adani Ports SEZ',
    type: 'New Warehouse',
    icon: '🏭',
    border: 'border-purple-500',
    avatar: 'AP',
  },
  {
    id: 'm5',
    company: 'Godrej Process Eq.',
    type: 'ISO 9001:2015',
    icon: '📜',
    border: 'border-amber-500',
    avatar: 'GP',
  },
];

export const FeedPage: React.FC<FeedPageProps> = ({ companyId }) => {
  const [activeTab, setActiveTab] = useState<FeedTabKey>('for_you');
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [composerDefaultText, setComposerDefaultText] = useState('');
  const [composerDefaultType, setComposerDefaultType] = useState<Post['type']>('update');
  const [selectedTag, setSelectedTag] = useState<string | undefined>(undefined);

  const fetchFeed = async (tab: FeedTabKey, nextCursor?: string) => {
    if (!nextCursor) setLoading(true);
    try {
      const page = await apiClient.getFeed(nextCursor, 20, tab);
      if (nextCursor) {
        setPosts((prev) => [...prev, ...(page.items || [])]);
      } else {
        setPosts(page.items || []);
      }
      setCursor(page.nextCursor);
      setHasMore(Boolean(page.nextCursor));
    } catch {
      if (!nextCursor) setPosts([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchFeed(activeTab);
  }, [activeTab, companyId]);

  const handleSelectTab = (tab: FeedTabKey) => {
    if (activeTab === tab) return;
    setActiveTab(tab);
    setCursor(undefined);
  };

  const handleSelectDraft = (draft: PostDraft) => {
    setComposerDefaultText(draft.suggestedText);
    setComposerDefaultType(draft.suggestedType);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHashtagFilter = (tag: string) => {
    setSelectedTag((prev) => (prev === tag ? undefined : tag));
  };

  // Filter posts locally if hashtag is selected
  const displayedPosts = selectedTag
    ? posts.filter(
        (p) =>
          p.text.toLowerCase().includes(selectedTag.toLowerCase()) ||
          p.hashtags?.some((h) => h.toLowerCase() === selectedTag.toLowerCase().replace('#', ''))
      )
    : posts;

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Page Title & Breadcrumb */}
      <div className="mb-6 flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <span>OneBridge Grid</span>
            <span className="text-xs px-2 py-0.5 rounded font-bold uppercase tracking-wider bg-[#F37021] text-[#1B2A4A]">
              B2B Social Network
            </span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Verified Indian business network • Physical smart card digital trust • Zero spam
          </p>
        </div>

        {selectedTag && (
          <div className="flex items-center gap-2 bg-[#252525] border border-[#3A3A3A] px-3 py-1.5 rounded-lg text-xs text-gray-200">
            <span>Filtering by: <strong className="text-[#F37021]">{selectedTag}</strong></span>
            <button
              type="button"
              onClick={() => setSelectedTag(undefined)}
              className="text-gray-400 hover:text-white font-bold"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* 3-Column Social Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Member Profile & Rail */}
        <div className="lg:col-span-3">
          <LeftProfileRail />
        </div>

        {/* Center Column: Feed Stream */}
        <main className="lg:col-span-6 space-y-4">
          {/* Milestone / Stories Highlight Bar */}
          <section
            aria-label="Network business milestones"
            className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-3 shadow-sm overflow-x-auto no-scrollbar"
          >
            <div className="flex items-center gap-3 min-w-max">
              {MILESTONES_HIGHLIGHTS.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col items-center text-center cursor-pointer group w-20 shrink-0"
                >
                  <div
                    className={`w-14 h-14 rounded-full p-0.5 border-2 ${item.border} bg-[#141414] flex items-center justify-center relative transition-transform group-hover:scale-105`}
                  >
                    <div className="w-full h-full rounded-full bg-[#242424] flex items-center justify-center font-bold text-xs text-[#F37021]">
                      {item.avatar}
                    </div>
                    <span className="absolute bottom-0 right-0 text-xs">{item.icon}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-gray-200 mt-1 truncate w-full">
                    {item.company}
                  </span>
                  <span className="text-[9px] text-gray-400 truncate w-full">{item.type}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Suggested activity drafts tray */}
          <DraftsTray onSelectDraft={handleSelectDraft} companyId={companyId} />

          {/* Social Post Composer */}
          <PostComposer
            key={`${composerDefaultText}-${composerDefaultType}`}
            companyId={companyId}
            defaultText={composerDefaultText}
            defaultType={composerDefaultType}
            onPostCreated={() => {
              setComposerDefaultText('');
              fetchFeed(activeTab);
            }}
          />

          {/* Sticky Feed Tabs Bar */}
          <div className="sticky top-0 z-20 bg-[#121212]/95 backdrop-blur-md pt-2 pb-3">
            <div
              role="tablist"
              aria-label="Feed sections"
              className="flex bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-1 gap-1"
            >
              {FEED_TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    role="tab"
                    id={`tab-${tab.key}`}
                    aria-selected={isActive}
                    aria-controls={`tabpanel-${tab.key}`}
                    type="button"
                    onClick={() => handleSelectTab(tab.key)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-bold transition-all min-h-[44px] ${
                      isActive
                        ? 'bg-[#F37021] text-[#1B2A4A] shadow-md'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-[#252525]'
                    }`}
                  >
                    <span>{tab.icon}</span>
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Posts Stream */}
          <div
            role="tabpanel"
            id={`tabpanel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
            className="space-y-4"
          >
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-6 animate-pulse"
                  >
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
            ) : displayedPosts.length === 0 ? (
              <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-10 text-center text-gray-400">
                <span className="text-3xl block mb-2">🤝</span>
                <p className="text-base font-bold text-gray-200 mb-1">
                  {selectedTag ? `No updates found for ${selectedTag}` : 'No updates in this stream yet'}
                </p>
                <p className="text-xs mb-4 text-gray-400">
                  Follow leading manufacturers, suppliers, and procurement teams to populate your verified feed.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {displayedPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onPostUpdated={(updated) => {
                      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                    }}
                    onRepostSuccess={() => {
                      fetchFeed(activeTab);
                    }}
                  />
                ))}

                {hasMore && (
                  <div className="pt-4 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setLoadingMore(true);
                        fetchFeed(activeTab, cursor);
                      }}
                      disabled={loadingMore}
                      className="px-6 py-2.5 rounded-lg bg-[#262626] text-gray-200 text-xs font-bold hover:bg-[#333333] transition-colors min-h-[44px]"
                    >
                      {loadingMore ? 'Loading updates...' : 'Load more updates'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Right Column: Trending Topics, KYB Recommendations & RFQs */}
        <div className="lg:col-span-3">
          <RightTrendingRail
            onSelectHashtag={handleHashtagFilter}
            selectedHashtag={selectedTag}
          />
        </div>
      </div>
    </div>
  );
};
