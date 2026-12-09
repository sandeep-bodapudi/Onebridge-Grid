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
    { id: 'my_posts', label: 'My Posts', icon: '', count: postCount },
    { id: 'saved_items', label: 'Saved Items', icon: '' },
    { id: 'network_graph', label: 'Network Graph', icon: '' },
    { id: 'analytics', label: 'Analytics', icon: '' },
  ];

  return (
    <aside
      aria-label="Profile and quick navigation"
      className="hidden lg:block sticky top-6 space-y-4"
    >
      {/* Mini Profile Card */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden shadow-sm p-4">
        {!profile && problem === 'missing' ? (
          <p className="text-xs text-muted">
            You have not created your profile yet.{' '}
            <a href="/profile" className="inline-block min-h-[44px] py-3 font-semibold text-muted underline">
              Create your profile
            </a>
          </p>
        ) : !profile ? (
          <p className="text-xs text-muted">{problem ? 'Could not load your profile.' : 'Loading your profile…'}</p>
        ) : (
          <>
            <div className="mb-3">
              {profile.photoUrl ? (
                <img
                  src={profile.photoUrl}
                  alt={name}
                  className="w-16 h-16 rounded-full object-cover bg-selected"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-selected flex items-center justify-center font-bold text-xl text-muted">
                  {name.charAt(0)}
                </div>
              )}
            </div>
            {initialProfile?.isVerified ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 mb-2 rounded text-[10px] font-bold bg-selected text-muted">
                Business verified
              </span>
            ) : null}
            <h2 className="text-base font-bold text-muted">{name}</h2>
            {profile.handle && <p className="text-xs text-muted">@{profile.handle}</p>}
            {profile.headline && (
              <p className="text-xs text-muted mt-1 line-clamp-2 leading-relaxed">{profile.headline}</p>
            )}
            {profile.city && (
              <p className="text-[11px] text-muted mt-1 flex items-center gap-1">
                {profile.city}
              </p>
            )}
            {followerCount !== undefined && postCount !== undefined && (
              <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-line text-center">
                <div className="p-2 rounded-lg bg-surface border border-line">
                  <span className="block text-sm font-bold text-muted">{followerCount.toLocaleString('en-IN')}</span>
                  <span className="text-[10px] text-muted uppercase tracking-wider">Followers</span>
                </div>
                <div className="p-2 rounded-lg bg-surface border border-line">
                  <span className="block text-sm font-bold text-muted">{postCount}</span>
                  <span className="text-[10px] text-muted uppercase tracking-wider">Posts</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Quick Navigation Pills */}
      <div className="bg-surface border border-line rounded-xl p-3 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted px-2 py-1 mb-1">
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
                    ? 'bg-action text-ink font-bold'
                    : 'text-muted hover:bg-selected hover:text-ink'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.count !== undefined && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      isActive ? 'bg-surface text-ink' : 'bg-selected text-muted border border-line'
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
