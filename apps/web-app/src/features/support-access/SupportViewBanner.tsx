'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { apiClient } from '../../api-client';

/** On every page while OneBridge support is viewing an account. */
export function SupportViewBanner() {
  const pathname = usePathname();
  const [view, setView] = useState<{ expiresAt: string; name: string } | null>(null);

  useEffect(() => {
    const current = apiClient.getSupportView();
    if (!current) {
      setView(null);
      return;
    }
    setView({ expiresAt: current.expiresAt, name: 'this person' });
    apiClient
      .getMe()
      .then((me) => {
        const name = (me as { person?: { name?: string } }).person?.name?.trim();
        if (name) setView({ expiresAt: current.expiresAt, name });
      })
      .catch(() => undefined);
  }, [pathname]);

  if (!view) return null;

  return (
    <div role="status" className="sticky top-0 z-[100] flex flex-wrap items-center justify-between gap-3 bg-[#f37021] px-4 py-2 text-sm font-semibold text-[#131213]">
      <span>
        OneBridge support is viewing this account as {view.name}. Ends at{' '}
        {new Date(view.expiresAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. Nothing can be changed.
      </span>
      <button
        type="button"
        className="inline-flex min-h-[44px] items-center rounded-lg bg-[#131213] px-4 text-[#f2efe9]"
        onClick={() => {
          apiClient.clear();
          window.location.assign('/login');
        }}
      >
        Close view
      </button>
    </div>
  );
}
