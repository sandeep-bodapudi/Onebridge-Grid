'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, BadgeCheck, ToggleLeft, Bell, LifeBuoy, CreditCard, GraduationCap } from 'lucide-react';
import { signOutOps } from './ops-auth';
import type { OpsSession } from './types';

export interface OpsShellProps {
  session: OpsSession;
  children: React.ReactNode;
}

type Item = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  /** Shown only when this feature is switched on for the pilot. */
  feature?: 'nfc_orders' | 'student_plan';
};

const NAV_ITEMS: Item[] = [
  { href: '/kyb', label: 'Business verification', icon: BadgeCheck },
  { href: '/tenants', label: 'Companies', icon: Building2 },
  { href: '/flags', label: 'Feature switches', icon: ToggleLeft },
  { href: '/notifications', label: 'Message delivery', icon: Bell },
  { href: '/support', label: 'Support access', icon: LifeBuoy },
  { href: '/nfc', label: 'NFC card orders', icon: CreditCard, feature: 'nfc_orders' },
  { href: '/students', label: 'Student review', icon: GraduationCap, feature: 'student_plan' },
];

/** Features that are off at launch stay out of the menu. Set NEXT_PUBLIC_OPS_FEATURES=nfc_orders,student_plan to show them. */
const ON = (process.env.NEXT_PUBLIC_OPS_FEATURES ?? '').split(',').map((s) => s.trim());
export const visibleNav = (features: readonly string[] = ON) => NAV_ITEMS.filter((i) => !i.feature || features.includes(i.feature));

export const OpsShell: React.FC<OpsShellProps> = ({ session, children }) => {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-page text-ink flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-surface border-b md:border-b-0 md:border-r border-line flex flex-col shrink-0">
        <div className="p-5 border-b border-line flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-action text-on-action font-black flex items-center justify-center text-sm" aria-hidden="true">
            OB
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight block">OneBridge Ops</span>
            <span className="text-xs text-muted block">Internal console</span>
          </div>
        </div>

        <nav aria-label="Ops" className="p-3 flex flex-wrap gap-1 md:flex-col md:flex-nowrap flex-1">
          {visibleNav().map((item) => {
            const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 min-h-[44px] px-3.5 rounded-xl text-sm font-semibold border-l-4 ${
                  isActive ? 'bg-selected text-ink border-action' : 'text-muted border-transparent hover:text-ink hover:bg-selected'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden={true} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line space-y-2">
          <p className="text-sm truncate font-medium">{session.name || session.email || session.personId}</p>
          <p className="text-xs text-muted">Signed in with a second step. Roles: {session.platformRoles.join(', ')}</p>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="min-h-14 border-b border-line bg-page px-6 flex items-center justify-between sticky top-0 z-10">
          <p className="text-sm text-muted">Everything you do here is recorded.</p>
          <button
            type="button"
            onClick={() => void signOutOps()}
            className="min-h-[44px] px-3 rounded-lg border border-line-strong text-sm font-semibold hover:bg-selected"
          >
            Sign out
          </button>
        </header>
        <div className="p-6 flex-1">{children}</div>
      </main>
    </div>
  );
};
