'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Avatar, Button, ErrorState, PageHeader, Skeleton, formatRelativeTime, greetingFor } from '@onebridge/ui-kit';
import type { BrandKit, CardSummary, Conversation, LeadSummary, Organization, OverviewStats } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface HomeFeatureProps {
  tenantId: string;
  isAdmin: boolean;
  firstName: string;
  companyName: string;
  org: Organization | null;
  brandKit: BrandKit | null;
  selfPersonId?: string;
  leadsEnabled: boolean;
  /** Opens one of the areas, for example '/people'. */
  onOpen: (route: string) => void;
}

interface HomeData {
  stats: OverviewStats;
  cards: CardSummary[];
  seatCount: number;
  ownSeatId: string | null;
  leads: LeadSummary[];
  conversations: Conversation[];
}

interface SetupStep {
  id: string;
  label: string;
  done: boolean;
  /** Shown on the right of the row when it is not done. */
  state?: string;
  cta: string;
  route: string;
}

const card = 'rounded-2xl bg-surface border border-line';

/** How a number changed since the 14 days before, in plain words. */
export function changeNote(now: number, before: number, unit: string): string {
  if (now === 0 && before === 0) return 'Nothing yet';
  const diff = now - before;
  if (diff === 0) return `Same as the 14 days before`;
  const n = Math.abs(diff);
  return `${n} ${diff > 0 ? 'more' : 'fewer'} ${n === 1 ? unit.replace(/s$/, '') : unit} than the 14 days before`;
}

/** The setup steps, in the order the owner should do them. */
export function setupSteps(args: { org: Organization | null; brandKit: BrandKit | null; cards: CardSummary[]; ownSeatId: string | null; seatCount: number }): SetupStep[] {
  const { org, brandKit, cards, ownSeatId, seatCount } = args;
  const ownCard = ownSeatId ? cards.find((c) => (c.seatId || c.id) === ownSeatId) : undefined;
  const verified = Boolean(org?.verifiedBadge);
  return [
    { id: 'brand', label: 'Add your logo and colours', done: Boolean(brandKit?.logo || org?.logo), cta: 'Add logo', route: '/settings/company' },
    { id: 'card', label: 'Create your own card', done: ownCard?.status === 'published', cta: 'Open my card', route: '/people' },
    {
      id: 'verify',
      label: 'Verify your business',
      done: verified,
      state: org?.gstin ? 'In review' : 'Add your GSTIN',
      cta: org?.gstin ? 'See status' : 'Add GSTIN',
      route: '/settings/verification',
    },
    { id: 'team', label: 'Add your team', done: seatCount > 1, cta: 'Add people', route: '/people' },
    { id: 'standee', label: 'Print your counter QR stand', done: false, state: 'Later', cta: 'Get QR codes', route: '/people' },
  ];
}

export const HomeFeature: React.FC<HomeFeatureProps> = ({ tenantId, isAdmin, firstName, companyName, org, brandKit, selfPersonId, leadsEnabled, onOpen }) => {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [stats, cards, seats, leads, inbox] = await Promise.all([
        apiClient.getOverviewStats(tenantId),
        apiClient.listCardSummaries(tenantId).catch(() => [] as CardSummary[]),
        apiClient.listSeats(tenantId, { limit: 100 }).catch(() => null),
        leadsEnabled ? apiClient.listLeads(tenantId).catch(() => [] as LeadSummary[]) : Promise.resolve([] as LeadSummary[]),
        apiClient.listConversations({ folder: 'inbox' }, tenantId).catch(() => null),
      ]);
      const own = seats?.items?.find((s) => s.personId && s.personId === selfPersonId);
      setData({
        stats,
        cards,
        seatCount: seats?.items?.length ?? 0,
        ownSeatId: own?.id ?? null,
        leads,
        conversations: inbox?.items ?? [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Home');
    }
  }, [tenantId, leadsEnabled, selfPersonId]);

  useEffect(() => {
    void load();
  }, [load]);

  const header = <PageHeader title={`${greetingFor()}, ${firstName}`} subtitle={isAdmin ? 'Here is what needs your attention.' : `Here is how your card is doing at ${companyName}.`} />;

  if (error) {
    return (
      <div className="space-y-6" data-testid="home-feature">
        {header}
        <ErrorState title="We could not load Home" description="Your numbers are safe. Check your connection and try again." onRetry={() => void load()} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6" data-testid="home-feature" aria-busy="true">
        {header}
        <Skeleton height={180} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton height={110} />
          <Skeleton height={110} />
          <Skeleton height={110} />
        </div>
      </div>
    );
  }

  const period = data.stats.period;
  const steps = isAdmin ? setupSteps({ org, brandKit, cards: data.cards, ownSeatId: data.ownSeatId, seatCount: data.seatCount }) : [];
  // "Print your counter QR stand" is a nice-to-have: the checklist is finished once the other four are done.
  const required = steps.filter((s) => s.id !== 'standee');
  const doneCount = required.filter((s) => s.done).length;
  const setupComplete = required.every((s) => s.done);
  const next = steps.find((s) => !s.done);

  const tiles = period
    ? [
        { value: period.views, label: period.views === 1 ? 'person opened your cards' : 'people opened your cards', note: changeNote(period.views, period.previousViews, 'views') },
        { value: period.saves, label: period.saves === 1 ? 'person saved a contact to their phone' : 'people saved a contact to their phone', note: 'From QR codes and shared links' },
        ...(leadsEnabled || period.leads > 0
          ? [{ value: period.leads, label: period.leads === 1 ? 'person shared their details' : 'people shared their details', note: changeNote(period.leads, period.previousLeads, 'leads') }]
          : []),
      ]
    : [];

  const newestMessages = data.conversations.filter((c) => c.lastMessage).slice(0, 3);

  return (
    <div className="space-y-8" data-testid="home-feature">
      {header}

      {isAdmin && !setupComplete ? (
        <section aria-labelledby="home-setup" className={`${card} p-5 md:p-6 flex flex-wrap gap-6 md:gap-8`} data-testid="home-setup">
          <div className="flex-1 basis-64 flex flex-col gap-3">
            <h2 id="home-setup" className="text-xl font-bold text-ink">
              Finish setting up
            </h2>
            <p className="text-base text-muted">
              {doneCount} of {required.length} done.{next ? ` Next: ${next.label.charAt(0).toLowerCase()}${next.label.slice(1)}.` : ''}
            </p>
            <div className="h-2 rounded-full bg-selected overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={required.length} aria-valuenow={doneCount} aria-label="Setup progress">
              <div className="h-full bg-ink" style={{ width: `${(doneCount / required.length) * 100}%` }} />
            </div>
            {next ? (
              <Button variant="primary" className="self-start mt-2" onClick={() => onOpen(next.route)}>
                {next.cta}
              </Button>
            ) : null}
          </div>
          <ol className="flex-1 basis-80 flex flex-col gap-1">
            {steps.map((s) => (
              <li key={s.id} className={`flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] ${next?.id === s.id ? 'bg-selected' : ''}`}>
                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 ${s.done ? 'bg-ink border-ink text-page' : 'border-line-strong text-transparent'}`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span className={`flex-1 text-base ${s.done ? 'text-muted' : next?.id === s.id ? 'font-bold text-ink' : 'text-ink'}`}>{s.label}</span>
                <span className="text-sm text-muted">{s.done ? 'Done' : next?.id === s.id ? 'Next' : (s.state ?? 'Later')}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="home-week" className="space-y-3">
        <h2 id="home-week" className="text-lg font-bold text-ink">
          Last 14 days
        </h2>
        {tiles.length === 0 ? (
          <p className="text-base text-muted">Numbers appear here once people open your cards.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="home-stats">
            {tiles.map((t) => (
              <div key={t.label} className={`${card} p-5 flex flex-col gap-1`}>
                <span className="text-[34px] leading-tight font-bold tracking-tight tabular-nums text-ink">{t.value}</span>
                <span className="text-base font-semibold text-ink">{t.label}</span>
                <span className="text-sm text-muted">{t.note}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {leadsEnabled ? (
        <section aria-labelledby="home-leads" className={`${card} overflow-hidden`} data-testid="home-leads">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
            <h2 id="home-leads" className="text-lg font-bold text-ink">
              Newest leads
            </h2>
            <button type="button" onClick={() => onOpen('/leads')} className="min-h-[44px] text-sm font-bold text-link underline">
              See all leads
            </button>
          </div>
          {data.leads.length === 0 ? (
            <p className="px-5 py-6 text-base text-muted">
              No leads yet. When a visitor taps <span className="font-semibold text-ink">Share your details</span> on a card, they appear here.
            </p>
          ) : (
            <ul>
              {data.leads.slice(0, 4).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3.5 px-5 py-3.5 border-b border-line last:border-b-0">
                  <Avatar name={l.name} size="md" />
                  <span className="flex-1 basis-56 min-w-0 flex flex-col">
                    <span className="text-base font-bold text-ink truncate">{[l.name, l.company].filter(Boolean).join(', ')}</span>
                    <span className="text-sm text-muted truncate">{l.note || 'Shared their details'}</span>
                  </span>
                  <span className="text-sm text-muted">{l.ownerName ? `${l.ownerName}, ` : ''}{formatRelativeTime(l.createdAt)}</span>
                  <a
                    href={`tel:${l.phone}`}
                    aria-label={`Call ${l.name}`}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-control border border-line-strong bg-surface text-ink text-sm font-bold hover:bg-selected"
                  >
                    Call
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {newestMessages.length > 0 ? (
        <section aria-labelledby="home-messages" className={`${card} overflow-hidden`} data-testid="home-messages">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
            <h2 id="home-messages" className="text-lg font-bold text-ink">
              Newest messages
            </h2>
            <button type="button" onClick={() => onOpen('/messages?inbox=company')} className="min-h-[44px] text-sm font-bold text-link underline">
              Open messages
            </button>
          </div>
          <ul>
            {newestMessages.map((c) => {
              const other = c.participants.find((p) => p.id !== c.viewer?.id) ?? c.participants[0];
              return (
                <li key={c.id} className="flex items-center gap-3.5 px-5 py-3.5 border-b border-line last:border-b-0">
                  <Avatar name={other?.name || '?'} size="md" />
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="text-base font-bold text-ink truncate">{other?.name || 'Someone'}</span>
                    <span className="text-sm text-muted truncate">{c.lastMessage?.text || 'Sent an attachment'}</span>
                  </span>
                  {c.unreadCount > 0 ? <span className="text-sm font-bold text-ink">{c.unreadCount} new</span> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
};
