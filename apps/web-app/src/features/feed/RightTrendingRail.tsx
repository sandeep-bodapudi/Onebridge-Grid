'use client';

import React, { useState } from 'react';

export interface RightTrendingRailProps {
  onSelectHashtag?: (tag: string) => void;
  selectedHashtag?: string;
}

interface BusinessRecommendation {
  id: string;
  name: string;
  handle: string;
  sector: string;
  location: string;
  avatarText: string;
  isKybVerified: boolean;
}

const VERIFIED_BUSINESSES: BusinessRecommendation[] = [
  {
    id: 'biz-1',
    name: 'Bharat Logistics Hub',
    handle: 'bharatlogistics',
    sector: 'Multi-modal Freight & Warehousing',
    location: 'Bhiwandi, MH',
    avatarText: 'BL',
    isKybVerified: true,
  },
  {
    id: 'biz-2',
    name: 'Kalyan Industrial Supplies',
    handle: 'kalyanind',
    sector: 'Precision Fasteners & CNC Works',
    location: 'Coimbatore, TN',
    avatarText: 'KI',
    isKybVerified: true,
  },
  {
    id: 'biz-3',
    name: 'Apex Trade Finance',
    handle: 'apexfintech',
    sector: 'Invoice Discounting & Working Capital',
    location: 'Bengaluru, KA',
    avatarText: 'AF',
    isKybVerified: true,
  },
];

const TRENDING_HASHTAGS = [
  { tag: '#MakeInIndia', postCount: '1.4k posts' },
  { tag: '#B2BLogistics', postCount: '920 posts' },
  { tag: '#Fintech', postCount: '840 posts' },
  { tag: '#SMEGrowth', postCount: '650 posts' },
  { tag: '#IndustrialSupply', postCount: '510 posts' },
];

const ACTIVE_RFQS = [
  {
    id: 'rfq-1',
    title: '500 MT TMT Rebar Fe550D',
    industry: 'Infrastructure & Construction',
    value: '₹2.8 Cr',
    location: 'Delhi-NCR',
    closingIn: '3 days left',
  },
  {
    id: 'rfq-2',
    title: '25,000 sq.ft Grade-A Warehouse Lease',
    industry: 'Logistics & 3PL',
    value: '₹14 Lakhs/mo',
    location: 'JNPT Port, Navi Mumbai',
    closingIn: '5 days left',
  },
  {
    id: 'rfq-3',
    title: 'Automotive Precision Bushings (50k pcs)',
    industry: 'OEM Manufacturing',
    value: '₹45 Lakhs',
    location: 'Pune Auto Cluster',
    closingIn: '1 day left',
  },
];

export const RightTrendingRail: React.FC<RightTrendingRailProps> = ({
  onSelectHashtag,
  selectedHashtag,
}) => {
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});

  const toggleFollow = (id: string) => {
    setFollowingMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <aside
      aria-label="Trending business topics and recommendations"
      className="hidden lg:block sticky top-6 space-y-4"
    >
      {/* Who to Follow (KYB Verified) */}
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200 flex items-center gap-1.5">
            <span>🏢</span> Who to Follow
          </h3>
          <span className="text-[10px] text-gray-400 font-semibold uppercase">KYB Network</span>
        </div>

        <div className="space-y-3">
          {VERIFIED_BUSINESSES.map((biz) => {
            const isFollowing = Boolean(followingMap[biz.id]);
            return (
              <div
                key={biz.id}
                className="flex items-start justify-between gap-2 p-2 rounded-lg hover:bg-[#222222] transition-colors"
              >
                <div className="flex items-start gap-2.5 overflow-hidden">
                  <div className="w-9 h-9 rounded-full bg-[#262626] border border-[#3A3A3A] flex items-center justify-center font-bold text-xs text-[#F37021] shrink-0">
                    {biz.avatarText}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-xs font-semibold text-gray-100 truncate">{biz.name}</p>
                      {biz.isKybVerified && (
                        <span
                          title="Verified Business"
                          className="w-3.5 h-3.5 rounded-full bg-[#A04E08]/30 text-[#F37021] flex items-center justify-center text-[9px] font-black border border-[#A04E08]"
                        >
                          ✓
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400 truncate">@{biz.handle}</p>
                    <p className="text-[10px] text-gray-500 truncate mt-0.5">{biz.sector}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFollow(biz.id)}
                  aria-label={isFollowing ? `Unfollow ${biz.name}` : `Follow ${biz.name}`}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 min-h-[44px] flex items-center justify-center ${
                    isFollowing
                      ? 'bg-[#2A2A2A] text-gray-300 border border-[#3D3D3D] hover:border-red-500/50 hover:text-red-400'
                      : 'bg-[#F37021] text-[#1B2A4A] hover:brightness-105 shadow-sm'
                  }`}
                >
                  {isFollowing ? 'Following' : '+ Follow'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trending Topics & Hashtags */}
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-4 shadow-sm">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200 mb-3 flex items-center gap-1.5">
          <span>📈</span> Trending Topics
        </h3>

        <div className="flex flex-wrap gap-2">
          {TRENDING_HASHTAGS.map(({ tag, postCount }) => {
            const isSelected = selectedHashtag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectHashtag?.(tag)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors min-h-[44px] ${
                  isSelected
                    ? 'bg-[#F37021] text-[#1B2A4A] font-bold'
                    : 'bg-[#242424] text-gray-300 hover:bg-[#2F2F2F] hover:text-white border border-[#333333]'
                }`}
              >
                <span>{tag}</span>
                <span
                  className={`text-[10px] font-semibold ${
                    isSelected ? 'text-[#1B2A4A]/80' : 'text-gray-500'
                  }`}
                >
                  {postCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active RFQs & Procurement Deals */}
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200 flex items-center gap-1.5">
            <span>⚡</span> Active RFQs & Deals
          </h3>
          <span className="text-[10px] text-emerald-400 font-bold px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-800">
            Live
          </span>
        </div>

        <div className="space-y-2.5">
          {ACTIVE_RFQS.map((rfq) => (
            <a
              key={rfq.id}
              href="/network/requirements"
              className="block p-2.5 rounded-lg bg-[#151515] border border-[#292929] hover:border-[#3D3D3D] transition-colors group"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#F37021]">
                  {rfq.industry}
                </span>
                <span className="text-[10px] text-gray-400">{rfq.closingIn}</span>
              </div>
              <p className="text-xs font-semibold text-gray-200 group-hover:text-white line-clamp-1">
                {rfq.title}
              </p>
              <div className="flex items-center justify-between mt-1 text-[11px]">
                <span className="font-bold text-gray-100">{rfq.value}</span>
                <span className="text-gray-500">{rfq.location}</span>
              </div>
            </a>
          ))}
        </div>

        <a
          href="/network/requirements"
          className="mt-3 flex items-center justify-center w-full px-3 py-2 rounded-lg bg-[#242424] text-[#F37021] text-xs font-semibold hover:bg-[#2C2C2C] transition-colors border border-[#333333] min-h-[44px]"
        >
          View All RFQs & Direct Inquiries →
        </a>
      </div>
    </aside>
  );
};
