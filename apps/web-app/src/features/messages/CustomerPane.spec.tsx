// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import type { Conversation } from '@onebridge/api-contracts';
import { CustomerPane } from './MessagesApp';

expect.extend(toHaveNoViolations);
afterEach(cleanup);

const conv = (patch: Partial<Conversation> = {}) =>
  ({
    id: 'c1',
    kind: 'member_card',
    participants: [
      { type: 'company', id: 't1', name: 'Acme Technologies', handle: 'acme' },
      { type: 'member', id: 'p9', name: 'Ravi Kumar', handle: 'ravi', headline: 'Procurement manager', verified: false },
    ],
    ownership: 'company',
    requestState: 'accepted',
    status: 'open',
    viewer: { type: 'company', id: 't1' },
    viaCardSeatId: 'OB-1-E0001',
    unreadCount: 0,
    updatedAt: new Date().toISOString(),
    ...patch,
  }) as unknown as Conversation;

describe('CustomerPane', () => {
  it('shows the customer and where the chat started, with no accessibility problems', async () => {
    const { container } = render(<CustomerPane conv={conv()} cardTitle="Head of sales" canCreateLead onCreateLead={async () => undefined} />);
    expect(screen.getByRole('heading', { name: 'Ravi Kumar' })).toBeTruthy();
    expect(screen.getByText('Procurement manager')).toBeTruthy();
    expect(screen.getByText('Head of sales’s card')).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('creates a lead only with a valid mobile number', async () => {
    const onCreateLead = vi.fn().mockResolvedValue(undefined);
    render(<CustomerPane conv={conv()} canCreateLead onCreateLead={onCreateLead} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create lead' }));
    const submit = screen.getAllByRole('button', { name: 'Create lead' })[0] as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '98220 12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create lead' }));
    await waitFor(() => expect(onCreateLead).toHaveBeenCalledWith({ name: 'Ravi Kumar', phone: '+919822012345', note: undefined }));
    expect((await screen.findByRole('status')).textContent).toContain('Lead created');
  });

  it('offers no Create lead when the chat did not start from a card', () => {
    render(<CustomerPane conv={conv({ viaCardSeatId: undefined })} canCreateLead onCreateLead={async () => undefined} />);
    expect(screen.queryByRole('button', { name: 'Create lead' })).toBeNull();
    expect(screen.getByText('Your company page')).toBeTruthy();
  });
});
