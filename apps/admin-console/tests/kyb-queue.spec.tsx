// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { KybQueueView } from '../src/KybQueueView';
import type { OpsSession } from '../src/types';

describe('F25 KYB Verification Queue UI', () => {
  const reviewerSession: OpsSession = {
    personId: 'ops-rev-1',
    name: 'Ops Reviewer',
    email: 'ops@onebridge.in',
    platformRoles: ['ops_reviewer'],
    mfaVerified: true,
  };

  it('renders KYB queue table and displays pending applications for ops reviewer', () => {
    render(<KybQueueView session={reviewerSession} />);

    expect(screen.getByText('KYB Verification Queue')).toBeDefined();
    expect(screen.getByText('Bharat Logistics & Express Private Limited')).toBeDefined();
    expect(screen.getByText('27AABCB1234F1Z8')).toBeDefined();
  });

  it('filters queue by status', () => {
    render(<KybQueueView session={reviewerSession} />);

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'verified' } });

    expect(screen.getByText('Acme Technologies Private Limited')).toBeDefined();
    expect(screen.queryByText('Bharat Logistics & Express Private Limited')).toBeNull();
  });

  it('opens review modal and allows approving an application', () => {
    render(<KybQueueView session={reviewerSession} />);

    // Click Review on first pending item
    const reviewButtons = screen.getAllByText('Review');
    fireEvent.click(reviewButtons[0]);

    expect(screen.getByText('KYB Application Inspection')).toBeDefined();
    expect(screen.getByText('Approve & Issue Verified Badge')).toBeDefined();

    // Click Approve
    const approveBtn = screen.getByText('Approve & Issue Verified Badge');
    fireEvent.click(approveBtn);

    expect(
      screen.getByText(/Approved KYB verification for Bharat Logistics & Express Private Limited/i)
    ).toBeDefined();
  });
});
