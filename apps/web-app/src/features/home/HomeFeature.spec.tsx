// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import type { CardSummary, LeadSummary, Organization, OverviewStats } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { HomeFeature, changeNote, setupSteps } from './HomeFeature';

expect.extend(toHaveNoViolations);

const org = { id: 't1', name: 'Sahyadri Steel Works', gstin: undefined, verifiedBadge: false } as unknown as Organization;
const cards = [{ id: 'c1', seatId: 's1', name: 'Meera Iyer', status: 'published' }] as unknown as CardSummary[];

/** Test data is partial on purpose; one explicit cast keeps each call readable. */
const as = <T,>(value: unknown): T => value as T;

function mockApi(overrides: { period?: object; leads?: object[]; seats?: object[]; conversations?: object[] } = {}) {
  vi.spyOn(apiClient, 'getOverviewStats').mockResolvedValue(
    as<OverviewStats>({
      cards: { total: 1, published: 1, draft: 0, pendingApproval: 0 },
      views: 200,
      saves: 30,
      qrScans: 10,
      leads: 9,
      period: { days: 14, views: 124, saves: 18, leads: 6, previousViews: 92, previousSaves: 12, previousLeads: 6, ...(overrides.period ?? {}) },
      daily: [],
      topCards: [],
    })
  );
  const lead = { id: 'l1', cardId: 'c1', name: 'Ravi Kumar', company: 'Hinjewadi Builders', phone: '+919800000001', note: 'Needs a rate for TMT bars', source: 'card', createdAt: new Date().toISOString(), ownerName: 'Meera Iyer' };
  vi.spyOn(apiClient, 'listCardSummaries').mockResolvedValue(cards);
  vi.spyOn(apiClient, 'listSeats').mockResolvedValue(as({ items: overrides.seats ?? [{ id: 's1', personId: 'p1' }] }));
  vi.spyOn(apiClient, 'listLeads').mockResolvedValue(as<LeadSummary[]>(overrides.leads ?? [lead]));
  vi.spyOn(apiClient, 'listConversations').mockResolvedValue(as({ items: overrides.conversations ?? [] }));
}

const baseProps = { tenantId: 't1', isAdmin: true, firstName: 'Arjun', companyName: 'Sahyadri Steel Works', org, brandKit: null, selfPersonId: 'p1', leadsEnabled: true, onOpen: () => undefined };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('changeNote', () => {
  it('says what changed in plain words', () => {
    expect(changeNote(124, 92, 'views')).toBe('32 more views than the 14 days before');
    expect(changeNote(3, 4, 'leads')).toBe('1 fewer lead than the 14 days before');
    expect(changeNote(5, 5, 'views')).toBe('Same as the 14 days before');
    expect(changeNote(0, 0, 'views')).toBe('Nothing yet');
  });
});

describe('setupSteps', () => {
  it('marks what is done from real data', () => {
    const steps = setupSteps({ org: { ...org, verifiedBadge: true, logo: 'x.png' } as Organization, brandKit: null, cards, ownSeatId: 's1', seatCount: 3 });
    expect(steps.map((s) => [s.id, s.done])).toEqual([
      ['brand', true],
      ['card', true],
      ['verify', true],
      ['team', true],
      ['standee', false],
    ]);
  });

  it('asks for the GSTIN first, then says it is in review', () => {
    const none = setupSteps({ org, brandKit: null, cards: [], ownSeatId: null, seatCount: 0 });
    expect(none.find((s) => s.id === 'verify')?.state).toBe('Add your GSTIN');
    const review = setupSteps({ org: { ...org, gstin: '27ABCDE1234F1Z5' } as Organization, brandKit: null, cards: [], ownSeatId: null, seatCount: 0 });
    expect(review.find((s) => s.id === 'verify')?.state).toBe('In review');
  });
});

describe('HomeFeature', () => {
  it('shows the setup checklist, the numbers in plain words and the newest leads', async () => {
    mockApi();
    const onOpen = vi.fn();
    const { container } = render(<HomeFeature {...baseProps} onOpen={onOpen} />);
    expect(await screen.findByText('Finish setting up')).toBeTruthy();
    expect(screen.getByText('1 of 4 done. Next: add your logo and colours.')).toBeTruthy();
    expect(screen.getByText('people opened your cards')).toBeTruthy();
    expect(screen.getByText('32 more views than the 14 days before')).toBeTruthy();
    expect(screen.getByText('Ravi Kumar, Hinjewadi Builders')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add logo' }));
    expect(onOpen).toHaveBeenCalledWith('/settings/company');
    // @ts-expect-error - the axe matcher is registered with expect.extend above
    expect(await axe(container)).toHaveNoViolations();
  });

  it('hides the checklist once setup is complete', async () => {
    mockApi({ seats: [{ id: 's1', personId: 'p1' }, { id: 's2', personId: 'p2' }] });
    render(<HomeFeature {...baseProps} org={{ ...org, verifiedBadge: true, logo: 'x.png' } as Organization} />);
    expect(await screen.findByText('Last 14 days')).toBeTruthy();
    expect(screen.queryByText('Finish setting up')).toBeNull();
  });

  it('shows an employee only their own results, with no setup checklist', async () => {
    mockApi();
    render(<HomeFeature {...baseProps} isAdmin={false} leadsEnabled={false} />);
    expect(await screen.findByText('Last 14 days')).toBeTruthy();
    expect(screen.queryByText('Finish setting up')).toBeNull();
    expect(screen.queryByText('Newest leads')).toBeNull();
  });

  it('shows an error with a way to try again when the numbers fail to load', async () => {
    vi.spyOn(apiClient, 'getOverviewStats').mockRejectedValueOnce(new Error('boom'));
    vi.spyOn(apiClient, 'listCardSummaries').mockResolvedValue([]);
    vi.spyOn(apiClient, 'listSeats').mockResolvedValue(as({ items: [] }));
    vi.spyOn(apiClient, 'listLeads').mockResolvedValue([]);
    vi.spyOn(apiClient, 'listConversations').mockResolvedValue(as({ items: [] }));
    render(<HomeFeature {...baseProps} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    mockApi();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Finish setting up')).toBeTruthy();
  });

  it('lists the newest messages when there are any', async () => {
    mockApi({
      conversations: [{ id: 'cv1', participants: [{ id: 'm1', name: 'Sunita Pawar', type: 'member', verified: false }], viewer: { type: 'company', id: 't1' }, lastMessage: { text: 'Can you send the brochure?' }, unreadCount: 2, updatedAt: new Date().toISOString() }],
    });
    render(<HomeFeature {...baseProps} />);
    expect(await screen.findByText('Newest messages')).toBeTruthy();
    expect(screen.getByText('Sunita Pawar')).toBeTruthy();
    expect(screen.getByText('2 new')).toBeTruthy();
  });
});
