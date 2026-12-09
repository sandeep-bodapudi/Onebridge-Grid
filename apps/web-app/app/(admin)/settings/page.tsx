'use client';

import React from 'react';
import Link from 'next/link';
import { EmptyState, PageHeader } from '@onebridge/ui-kit';
import { useAdmin } from '../../../src/shell/AdminFrame';

const sections = [
  { href: '/settings/company', title: 'Company and brand', body: 'Your logo, colours and what employees can change on their own cards.' },
  { href: '/settings/structure', title: 'Branches and teams', body: 'Your offices, and the teams people belong to.' },
  { href: '/settings/billing', title: 'Plan and billing', body: 'Your plan, invoices and how many cards you can have.' },
  { href: '/people', title: 'Who can manage', body: 'Choose who is an owner, an admin or an employee. Do it from each person in People and cards.' },
  { href: '/settings/verification', title: 'Business verification', body: 'Get the Verified badge on every card and on your website.' },
  { href: '/settings/history', title: 'History of changes', body: 'Who changed what, and when.' },
  { href: '/settings/appearance', title: 'Light or dark', body: 'Choose light, dark, or follow your device.' },
  { href: '/settings/notifications', title: 'Notifications', body: 'What we tell you about, and how.' },
  { href: '/settings/privacy', title: 'Your privacy', body: 'What we keep and how to download or delete it.' },
];

export default function SettingsPage() {
  const { isAdmin } = useAdmin();
  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" />
        <EmptyState message="Only owners and admins can change company settings." />
      </div>
    );
  }
  return (
    <div className="space-y-6" data-testid="settings-hub">
      <PageHeader title="Settings" subtitle="Everything about your company, in one place." />
      <ul className="grid gap-4 md:grid-cols-2">
        {sections.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="block h-full min-h-[44px] rounded-2xl bg-surface border border-line p-5 hover:bg-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="block text-lg font-bold text-ink">{s.title}</span>
              <span className="block text-base text-muted mt-1">{s.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
