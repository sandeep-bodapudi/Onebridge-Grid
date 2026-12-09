'use client';

import React from 'react';
import { PageHeader } from '@onebridge/ui-kit';
import { apiClient } from '../../../src/api-client';

const topics = [
  { title: 'Share your card', body: 'Open People and cards, choose a card and use its link or QR code. Anyone can open it without an app.' },
  { title: 'Add your team', body: 'Go to People and cards, then People, and add each person by phone number or email. They get an invite to claim their card.' },
  { title: 'See who shared their details', body: 'Leads shows everyone who tapped Share your details on one of your cards, with the card they came from.' },
  { title: 'Change your logo and colours', body: 'Open Settings, then Company and brand. Cards and your company website update together.' },
];

export default function HelpPage() {
  return (
    <div className="space-y-6" data-testid="help-page">
      <PageHeader title="Help" subtitle="Quick answers, and how to reach us." />
      <ul className="grid gap-4 md:grid-cols-2">
        {topics.map((t) => (
          <li key={t.title} className="rounded-2xl bg-surface border border-line p-5">
            <h2 className="text-lg font-bold text-ink">{t.title}</h2>
            <p className="text-base text-muted mt-1">{t.body}</p>
          </li>
        ))}
      </ul>
      <section className="rounded-2xl bg-surface border border-line p-5 space-y-2">
        <h2 className="text-lg font-bold text-ink">Talk to us</h2>
        <p className="text-base text-muted">Stuck, or something looks wrong? Tell us what you were doing and we will help.</p>
        <p>
          <a href="mailto:support@onebridge.in" className="inline-flex items-center min-h-[44px] font-bold text-link underline">
            support@onebridge.in
          </a>
        </p>
        <p className="text-sm text-muted">
          <a href={apiClient.publicPageUrl('/terms')} className="underline">Terms of Service</a>
          {' · '}
          <a href={apiClient.publicPageUrl('/privacy')} className="underline">Privacy Policy</a>
        </p>
      </section>
    </div>
  );
}
