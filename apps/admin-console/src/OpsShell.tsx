'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOutOps } from './ops-auth';
import type { OpsSession } from './types';

export interface OpsShellProps {
  session: OpsSession;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/moderation', label: 'Moderation Queue', icon: '🛡️', role: 'ops_reviewer' as const },
  { href: '/kyb', label: 'KYB Verifications', icon: '🏢', role: 'ops_reviewer' as const },
  { href: '/students', label: 'Student Applications', icon: '🎓', role: 'ops_reviewer' as const },
  { href: '/nfc', label: 'NFC Fulfilment', icon: '💳', role: 'fulfilment' as const },
  { href: '/notifications', label: 'Delivery Monitor', icon: '🔔', role: 'support' as const },
  { href: '/support', label: 'Support Access', icon: '🤝', role: 'support' as const },
  { href: '/tenants', label: 'Tenant Directory', icon: '🔍' },
  { href: '/flags', label: 'Feature Flags', icon: '🚩', role: 'super_admin' as const },
];

export const OpsShell: React.FC<OpsShellProps> = ({ session, children }) => {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#131213] text-[#f2efe9] flex flex-col md:flex-row font-sans">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-[#1a181a] border-r border-[#2d2b2d] flex flex-col shrink-0">
        <div className="p-5 border-b border-[#2d2b2d] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#f37021] text-[#131213] font-black flex items-center justify-center text-sm shadow-md">
              OB
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight block">OneBridge Ops</span>
              <span className="text-[10px] text-[#a39fa2] block uppercase tracking-wider">Internal Console</span>
            </div>
          </div>
          <span className="text-[10px] bg-emerald-950/80 text-emerald-300 border border-emerald-800/80 px-2 py-0.5 rounded font-mono font-medium">
            LIVE
          </span>
        </div>

        <nav className="p-3 flex flex-wrap gap-1 md:flex-col md:flex-nowrap flex-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-[#2b292b] text-[#f37021] border border-[#3e3c3e]'
                    : 'text-[#a39fa2] hover:text-[#f2efe9] hover:bg-[#201e20]'
                }`}
              >
                <span className="text-sm">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-4 border-t border-[#2d2b2d] bg-[#161516] space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs truncate font-medium text-[#f2efe9]">
              {session.name || session.email || session.personId}
            </div>
            <span className="text-[10px] bg-emerald-900/40 text-emerald-300 border border-emerald-700/60 px-1.5 py-0.5 rounded font-mono">
              MFA OK
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
            {session.platformRoles.map((r) => (
              <span
                key={r}
                className="text-[10px] px-2 py-0.5 rounded bg-[#252325] text-[#d6d2d5] border border-[#383638] font-mono"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="h-14 border-b border-[#2d2b2d] bg-[#171617]/80 backdrop-blur-sm px-6 flex items-center justify-between sticky top-0 z-10">
          <div className="text-xs text-[#a39fa2]">
            Operations Console &bull; Audit Logging Active
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => void signOutOps()}
              className="min-h-[44px] px-3 rounded-lg border border-[#383638] text-[#a39fa2] hover:text-[#f2efe9] hover:bg-[#252325] transition-colors"
            >
              Sign out
            </button>
          </div>
        </header>

        <div className="p-6 flex-1">{children}</div>
      </main>
    </div>
  );
};
