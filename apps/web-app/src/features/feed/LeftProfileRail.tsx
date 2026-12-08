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
  const [problem, setProblem] = useState<'none' | 'missing' | null>(null);

  useEffect(() => {
    if (initialProfile) return;
    let isMounted = true;
    apiClient
      .getMyProfile()
      .then((data) => {
        if (isMounted) setProfile(data);
      })
      .catch((err: { status?: number }) => {
        if (isMounted) setProblem(err?.status === 404 ? 'missing' : 'none');
      });
    return () => {
      isMounted = false;
    };
  }, [initialProfile]);

  const name = profile?.name ?? '';
  // Counts are shown only when someone really passes them in.
  const followerCount = initialProfile?.followerCount;
  const postCount = initialProfile?.postCount;

  const quickNav = [
    { id: 'my_posts', label: 'My Posts', icon: '📝', count: postCount },
    { id: 'saved_items', label: 'Saved Items', icon: '🔖' },
    { id: 'network_graph', label: 'Network Graph', icon: '🌐' },
    { id: 'analytics', label: 'Analytics', icon: '📊' },
  ];

  return (
    <aside
      aria-label="Profile and quick navigation"
      className="hidden lg:block sticky top-6 space-y-4"
    >
      {/* Mini Profile Card */}
      <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl overflow-hidden shadow-sm p-4">
        {!profile && problem === 'missing' ? (
          <p className="text-xs text-gray-400">
            You have not created your profile yet.{' '}
            <a href="/profile" className="inline-block min-h-[44px] py-3 font-semibold text-gray-100 underline">
              Create your profile
            </a>
          </p>
        ) : !profile ? (
          <p className="text-xs text-gray-400">{problem ? 'Could not load your profile.' : 'Loading your profile…'}</p>
        ) : (
          <>
            <div className="mb-3">
              {profile.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={name}
                  className="w-16 h-16 rounded-full object-cover bg-[#242424]"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-[#262626] flex items-center justify-center font-bold text-xl text-gray-100">
                  {name.charAt(0)}
                </div>
              )}
            </div>
            {initialProfile?.isVerified ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 mb-2 rounded text-[10px] font-bold bg-[#262626] text-gray-200">
                <span aria-hidden="true">🛡️</span> KYB Verified
              </span>
            ) : null}
            <h2 className="text-base font-bold text-gray-100">{name}</h2>
            {profile.handle && <p className="text-xs text-gray-400">@{profile.handle}</p>}
            {profile.headline && (
              <p className="text-xs text-gray-300 mt-1 line-clamp-2 leading-relaxed">{profile.headline}</p>
            )}
            {profile.city && (
              <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                <span aria-hidden="true">📍</span> {profile.city}
              </p>
            )}
            {followerCount !== undefined && postCount !== undefined && (
              <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-[#2D2D2D] text-center">
                <div className="p-2 rounded-lg bg-[#141414] border border-[#262626]">
                  <span className="block text-sm font-bold text-gray-100">{followerCount.toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider">Followers</span>
                </div>
                <div className="p-2 rounded-lg bg-[#141414] border border-[#262626]">
                  <span className="block text-sm font-bold text-gray-100">{postCount}</span>
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider">Posts</span>
                </div>
              </div>
            )}
          </>
        )}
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
                {item.count !== undefined && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      isActive ? 'bg-[#1B2A4A] text-white' : 'bg-[#262626] text-gray-400 border border-[#333333]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
