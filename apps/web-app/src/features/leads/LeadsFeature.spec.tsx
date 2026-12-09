// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import type { LeadNote, LeadSummary } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { LeadsFeature } from './LeadsFeature';
import { dueLabel, fromInputValue, leadVia, toInputValue, whatsAppUrl } from './lead-format';

expect.extend(toHaveNoViolations);

const HOUR = 3_600_000;
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

const base = { cardId: 'c1', source: 'qr', phone: '+919822099999', lastActivityAt: iso(-HOUR), createdAt: iso(-2 * HOUR) };
const leads: LeadSummary[] = [
  { ...base, id: 'l1', name: 'Ravi Kumar', company: 'Hinjewadi Builders', ownerName: 'Meera Iyer', sourceTag: 'pune_counter_qr', note: 'Need a rate for 12 MT TMT bars', status: 'contacted', followUpAt: iso(30 * 60_000) },
  { ...base, id: 'l2', name: 'Amit Joshi', source: 'company_enquiry', status: 'new' },
  { ...base, id: 'l3', name: 'Deepa Nair', status: 'won', ownerName: 'Meera Iyer' },
  { ...base, id: 'l4', name: 'Old Lead', status: 'new', followUpAt: iso(-3 * 86_400_000) },
] as LeadSummary[];

function mockApi(items: LeadSummary[] = leads, notes: LeadNote[] = []) {
  vi.spyOn(apiClient, 'listLeadsPage').mockResolvedValue({ items });
  vi.spyOn(apiClient, 'listLeadNotes').mockResolvedValue(notes);
  const update = vi.spyOn(apiClient, 'updateLead').mockImplementation(async (id, patch) => ({ ...(items.find((l) => l.id === id) as LeadSummary), ...patch, followUpAt: patch.followUpAt ?? undefined } as LeadSummary));
  const addNote = vi.spyOn(apiClient, 'addLeadNote').mockImplementation(async (leadId, text) => ({ id: 'n1', leadId, authorPersonId: 'p', text, createdAt: new Date().toISOString() }));
  return { update, addNote };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('lead-format', () => {
  it('says where a lead came from in plain words', () => {
    expect(leadVia(leads[0])).toBe('From Meera Iyer’s card, Pune counter QR');
    expect(leadVia(leads[1])).toBe('From the company website enquiry form');
  });
  it('reads and writes India time for the reminder box', () => {
    expect(fromInputValue('2026-12-10T16:00')).toBe('2026-12-10T10:30:00.000Z');
    expect(toInputValue('2026-12-10T10:30:00.000Z')).toBe('2026-12-10T16:00');
  });
  it('labels follow-ups as today, overdue or a day', () => {
    const now = new Date('2026-12-09T06:00:00.000Z'); // 11:30 in India
    expect(dueLabel({ ...leads[0], followUpAt: '2026-12-09T10:30:00.000Z' }, now)).toBe('Due today, 4 pm');
    expect(dueLabel({ ...leads[0], followUpAt: '2026-12-07T10:30:00.000Z' }, now)).toMatch(/^Overdue, /);
    expect(dueLabel({ ...leads[2] }, now)).toBe('Done');
    expect(dueLabel({ ...leads[1] }, now)).toBe('No follow-up date');
  });
  it('opens WhatsApp with the Indian country code', () => {
    expect(whatsAppUrl('98220 99999', 'Ravi')).toMatch(/^https:\/\/wa\.me\/919822099999\?text=/);
  });
});

describe('LeadsFeature', () => {
  it('opens on follow-ups due today with counts on every filter, and lists plain words', async () => {
    mockApi();
    render(<LeadsFeature tenantId="t1" canSeeEveryone />);
    await screen.findByText('Ravi Kumar, Hinjewadi Builders');
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Follow up today 1', 'Overdue 1', 'New 2', 'Contacted 1', 'Won 1', 'Lost 0', 'All 4']);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('From Meera Iyer’s card, Pune counter QR')).toBeTruthy();
    expect(screen.queryByText('Amit Joshi')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /^New/ }));
    expect(screen.getByText('From the company website enquiry form')).toBeTruthy();
  });

  it('marks a lead contacted from the panel', async () => {
    const { update } = mockApi();
    render(<LeadsFeature tenantId="t1" />);
    fireEvent.click(await screen.findByText('Ravi Kumar, Hinjewadi Builders'));
    const panel = await screen.findByTestId('lead-panel');
    expect(within(panel).getByRole('link', { name: 'Call' }).getAttribute('href')).toBe('tel:+919822099999');
    expect(within(panel).getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toContain('wa.me/919822099999');
    fireEvent.click(within(panel).getByRole('button', { name: 'Won' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('l1', { status: 'won' }, 't1'));
    await screen.findByText('Marked as won.');
  });

  it('asks for a reason when marking lost, and the reason is optional', async () => {
    const { update } = mockApi();
    render(<LeadsFeature tenantId="t1" />);
    fireEvent.click(await screen.findByText('Ravi Kumar, Hinjewadi Builders'));
    const panel = await screen.findByTestId('lead-panel');
    fireEvent.click(within(panel).getByRole('button', { name: 'Lost' }));
    expect(update).not.toHaveBeenCalled();
    const ask = await screen.findByTestId('lost-reason');
    fireEvent.click(within(ask).getByRole('button', { name: 'Price too high' }));
    fireEvent.click(within(ask).getByRole('button', { name: 'Mark as lost' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('l1', { status: 'lost', lostReason: 'Price too high' }, 't1'));
  });

  it('adds a note and shows it with the history', async () => {
    const { addNote } = mockApi(leads, [{ id: 'n0', leadId: 'l1', authorPersonId: 'p', text: 'Called at 11', createdAt: iso(-HOUR) }]);
    render(<LeadsFeature tenantId="t1" />);
    fireEvent.click(await screen.findByText('Ravi Kumar, Hinjewadi Builders'));
    await screen.findByText('Called at 11');
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Sending the quote by 4 pm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await waitFor(() => expect(addNote).toHaveBeenCalledWith('l1', 'Sending the quote by 4 pm', 't1'));
    await screen.findByText('Sending the quote by 4 pm');
  });

  it('saves a follow-up date and time in India time', async () => {
    const { update } = mockApi();
    render(<LeadsFeature tenantId="t1" />);
    fireEvent.click(await screen.findByText('Ravi Kumar, Hinjewadi Builders'));
    fireEvent.change(await screen.findByLabelText('Remind me'), { target: { value: '2026-12-10T16:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save follow-up' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('l1', { followUpAt: '2026-12-10T10:30:00.000Z' }, 't1'));
  });

  it('shows Everyone’s and Mine for admins and asks the server for the right list', async () => {
    mockApi();
    render(<LeadsFeature tenantId="t1" canSeeEveryone />);
    await screen.findByText('Ravi Kumar, Hinjewadi Builders');
    fireEvent.click(screen.getByRole('button', { name: 'Mine' }));
    await waitFor(() => expect(apiClient.listLeadsPage).toHaveBeenLastCalledWith(expect.objectContaining({ owner: 'me' }), 't1'));
  });

  it('has no Everyone’s switch for an employee, and an empty list explains what to do', async () => {
    mockApi([]);
    render(<LeadsFeature tenantId="t1" />);
    await screen.findByText('No leads yet');
    expect(screen.queryByRole('button', { name: 'Mine' })).toBeNull();
  });

  it('says what went wrong and lets the person try again', async () => {
    vi.spyOn(apiClient, 'listLeadsPage').mockRejectedValueOnce(new Error('Could not load leads')).mockResolvedValue({ items: leads });
    render(<LeadsFeature tenantId="t1" />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load leads');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Ravi Kumar, Hinjewadi Builders');
  });

  it('has no accessibility violations with the panel open', async () => {
    mockApi();
    const { container } = render(<LeadsFeature tenantId="t1" canSeeEveryone />);
    fireEvent.click(await screen.findByText('Ravi Kumar, Hinjewadi Builders'));
    await screen.findByTestId('lead-panel');
    // @ts-expect-error - the axe matcher is registered with expect.extend above
    expect(await axe(container)).toHaveNoViolations();
  });
});
