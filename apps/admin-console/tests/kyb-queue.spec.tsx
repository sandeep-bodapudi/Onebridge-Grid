// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { KybQueueView } from '../src/KybQueueView';
import type { OpsSession } from '../src/types';
import { opsApi } from '../src/ops-api';
import { INITIAL_QUEUE } from './fixtures/ops-data';

vi.mock('../src/ops-api', () => ({ LOAD_FAILED: 'Could not load. Try again.', opsApi: { listKybQueue: vi.fn(), decideKyb: vi.fn() } }));

describe('F25 Business verification UI', () => {
  const reviewerSession: OpsSession = {
    personId: 'ops-rev-1',
    name: 'Ops Reviewer',
    email: 'ops@onebridge.in',
    platformRoles: ['ops_reviewer'],
    mfaVerified: true,
  };

  beforeEach(() => {
    vi.mocked(opsApi.listKybQueue).mockResolvedValue(INITIAL_QUEUE);
    vi.mocked(opsApi.decideKyb).mockResolvedValue(undefined);
  });

  it('renders KYB queue table and displays pending applications for ops reviewer', async () => {
    render(<KybQueueView session={reviewerSession} />);
    await screen.findByText('Bharat Logistics & Express Private Limited');

    expect(screen.getByRole('heading', { name: 'Business verification' })).toBeDefined();
    expect(screen.getByText('Bharat Logistics & Express Private Limited')).toBeDefined();
    expect(screen.getByText('27AABCB1234F1Z8')).toBeDefined();
  });

  it('filters queue by status', async () => {
    render(<KybQueueView session={reviewerSession} />);
    await screen.findByText('Bharat Logistics & Express Private Limited');

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'verified' } });

    expect(screen.getByText('Acme Technologies Private Limited')).toBeDefined();
    expect(screen.queryByText('Bharat Logistics & Express Private Limited')).toBeNull();
  });

  it('opens review modal and allows approving an application', async () => {
    render(<KybQueueView session={reviewerSession} />);
    await screen.findByText('Bharat Logistics & Express Private Limited');

    // Click Review on first pending item
    const reviewButtons = screen.getAllByText('Review');
    fireEvent.click(reviewButtons[0]);

    expect(screen.getByText('Check this company')).toBeDefined();
    expect(screen.getByText('Approve and give the Verified badge')).toBeDefined();

    // Click Approve
    const approveBtn = screen.getByText('Approve and give the Verified badge');
    fireEvent.click(approveBtn);

    expect(
      await screen.findByText(/Approved business verification for Bharat Logistics & Express Private Limited/i)
    ).toBeDefined();
    expect(opsApi.decideKyb).toHaveBeenCalledWith('kyb-001', 'verified');
  });

  it('shows the failure and no rows when the service cannot be reached', async () => {
    vi.mocked(opsApi.listKybQueue).mockRejectedValue(new Error('Could not load. Try again.'));
    render(<KybQueueView session={reviewerSession} />);

    expect((await screen.findByRole('alert')).textContent).toContain('Could not load. Try again.');
    expect(screen.queryByText('Bharat Logistics & Express Private Limited')).toBeNull();
  });

  it('does not claim success when the decision is refused', async () => {
    vi.mocked(opsApi.decideKyb).mockRejectedValue(new Error('Your account does not have access to this. Ask a super admin.'));
    render(<KybQueueView session={reviewerSession} />);
    await screen.findByText('Bharat Logistics & Express Private Limited');

    fireEvent.click(screen.getAllByText('Review')[0]);
    fireEvent.click(screen.getByText('Approve and give the Verified badge'));

    expect(await screen.findByText(/does not have access/)).toBeDefined();
    expect(screen.queryByText(/Approved KYB verification/)).toBeNull();
  });
});
