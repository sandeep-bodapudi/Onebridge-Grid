'use client';

import React, { useEffect, useState } from 'react';
import type { MyProfile } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface LeftProfileRailProps {
  profile?: Partial<MyProfile> & {
    followerCount?: number;
    postCount?: number;
    isVerified?: boolean;
    networkScore?: number;
  };
  activeFilter?: string;
  onSelectFilter?: (filter: string) => void;
}

export const LeftProfileRail: React.FC<LeftProfileRailProps> = ({
  profile: initialProfile,
  activeFilter,
  onSelectFilter,
}) => {
  const [profile, setProfile] = useState<Partial<MyProfile> | null>(initialProfile || null);

  useEffect(() => {
    if (!initialProfile) {
      let isMounted = true;
      apiClient
        .getMyProfile()
        .then((data) => {
          if (isMounted) setProfile(data);
        })
        .catch(() => {
          // Fallback to default preview persona if not logged in
          if (isMounted) {
            setProfile({
              name: 'Aarav Sharma',
              handle: 'aaravsharma',
              headline: 'VP Procurement & Supply Chain | OneBridge Grid',
              city: 'Mumbai, MH',
            });
          }
        });
      return () => {
        isMounted = false;
      };
    }
  }, [initialProfile]);

  const name = profile?.name || 'Aarav Sharma';
  const handle = profile?.handle || 'aaravsharma';
  const headline = profile?.headline || 'VP Procurement & Supply Chain | OneBridge Grid';
  const city = profile?.city || 'Mumbai, MH';
  const followerCount = initialProfile?.followerCount ?? 1248;
  const postCount = initialProfile?.postCount ?? 42;

  const quickNav = [
    { id: 'my_posts', label: 'My Posts', icon: '📝', count: postCount },
    { id: 'saved_items', label: 'Saved Items', icon: '🔖', count: 12 },
    { id: 'network_graph', label: 'Network Graph', icon: '🌐', count: '500+' },
    { id: 'analytics', label: 'Analytics', icon: '📊', count: '+18%' },
  ];

  return (
    <aside
      aria-label="Profile and quick navigation"
      className="hidden lg:block sticky top-6 space-y-4"
    >
      {/* Mini Profile Card */}
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl overflow-hidden shadow-sm">
        {/* Banner */}
        <div className="h-20 bg-gradient-to-r from-[#242424] via-[#2F2F2F] to-[#1E1E1E] relative border-b border-[#2D2D2D]">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#F37021_1px,transparent_1px)] [background-size:12px_12px]" />
        </div>

        {/* Profile Content */}
        <div className="px-4 pb-4 -mt-10 relative">
          <div className="flex items-end justify-between mb-3">
            <div className="relative">
              {profile?.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={name}
                  className="w-16 h-16 rounded-full border-2 border-[#1A1A1A] object-cover bg-[#242424]"
                />
              ) : (
                <div className="w-16 h-16 rounded-full border-2 border-[#1A1A1A] bg-[#262626] flex items-center justify-center font-bold text-xl text-[#F37021]">
                  {name.charAt(0)}
                </div>
              )}
              <span
                title="KYB Verified Business Identity"
                className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#1A1A1A] flex items-center justify-center"
              >
                <span className="w-3 h-3 rounded-full bg-[#F37021] flex items-center justify-center text-[8px] text-[#1B2A4A] font-extrabold">
                  ✓
                </span>
              </span>
            </div>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#F37021]/15 text-[#F37021] border border-[#A04E08]/40">
              <span>🛡️</span> KYB Verified
            </span>
          </div>

          <div>
            <h2 className="text-base font-bold text-gray-100 flex items-center gap-1.5">
              <span>{name}</span>
            </h2>
            <p className="text-xs text-gray-400">@{handle}</p>
            <p className="text-xs text-gray-300 mt-1 line-clamp-2 leading-relaxed">{headline}</p>
            {city && (
              <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <span>📍</span> {city}
              </p>
            )}
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-[#2D2D2D] text-center">
            <div className="p-2 rounded-lg bg-[#141414] border border-[#262626]">
              <span className="block text-sm font-bold text-gray-100">
                {followerCount.toLocaleString()}
              </span>
              <span className="text-[10px] text-gray-400 uppercase tracking-wider">Followers</span>
            </div>
            <div className="p-2 rounded-lg bg-[#141414] border border-[#262626]">
              <span className="block text-sm font-bold text-gray-100">{postCount}</span>
              <span className="text-[10px] text-gray-400 uppercase tracking-wider">Posts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Navigation Pills */}
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-3 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 px-2 py-1 mb-1">
          Quick Access
        </h3>
        <nav aria-label="Social rail shortcuts" className="space-y-1">
          {quickNav.map((item) => {
            const isActive = activeFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectFilter?.(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-[#F37021] text-[#1B2A4A] font-bold'
                    : 'text-gray-300 hover:bg-[#262626] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    isActive
                      ? 'bg-[#1B2A4A] text-[#F37021]'
                      : 'bg-[#262626] text-gray-400 border border-[#333333]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Physical-Digital Trust Card */}
      <div className="bg-gradient-to-br from-[#1F1F1F] to-[#161616] border border-[#333333] rounded-xl p-4 text-xs">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-semibold text-gray-300 uppercase tracking-wider">
            NFC Digital Card Active
          </span>
        </div>
        <p className="text-[11px] text-gray-400 leading-relaxed mb-3">
          Your OneBridge smart card tap is linked to this verified business profile.
        </p>
        <a
          href="/dashboard/cards"
          className="inline-flex items-center justify-center w-full px-3 py-2 rounded-lg bg-[#262626] text-gray-200 text-xs font-semibold hover:bg-[#333333] transition-colors min-h-[44px]"
        >
          View Business Card
        </a>
      </div>
    </aside>
  );
};
