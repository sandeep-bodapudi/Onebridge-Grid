// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { StudentQueueView } from '../src/StudentQueueView';
import type { OpsSession } from '../src/types';

describe('F27 Student Verification Queue UI (Admin Console)', () => {
  const opsSession: OpsSession = {
    personId: 'ops-admin-1',
    name: 'Ops Reviewer',
    email: 'ops@onebridge.in',
    platformRoles: ['ops_reviewer'],
    mfaVerified: true,
  };

  it('renders student verification queue and displays pending applications', () => {
    render(<StudentQueueView session={opsSession} />);

    expect(screen.getByText('Student Verification Queue')).toBeDefined();
    expect(screen.getByText('Indian Institute of Technology Bombay')).toBeDefined();
    expect(screen.getByText('Shri Shivaji Rural Polytechnic')).toBeDefined();
    expect(screen.getByText('SENIOR REVIEW REQUIRED')).toBeDefined();
  });

  it('filters queue to senior review items only', () => {
    render(<StudentQueueView session={opsSession} />);

    const seniorReviewToggle = screen.getByText('Senior Review Only');
    fireEvent.click(seniorReviewToggle);

    expect(screen.getByText('Shri Shivaji Rural Polytechnic')).toBeDefined();
    expect(screen.queryByText('Indian Institute of Technology Bombay')).toBeNull();
  });

  it('opens application inspection modal with document links and allows approval', () => {
    render(<StudentQueueView session={opsSession} />);

    const reviewButtons = screen.getAllByText('Review');
    fireEvent.click(reviewButtons[0]);

    expect(screen.getByText('Student Application Inspection')).toBeDefined();
    expect(screen.getByText('Attached Documents')).toBeDefined();
    expect(screen.getByText('View ID Front ↗')).toBeDefined();

    const approveBtn = screen.getByText('Approve Student Plan');
    fireEvent.click(approveBtn);

    expect(
      screen.getByText(/Approved student verification for Indian Institute of Technology Bombay/i)
    ).toBeDefined();
  });

  it('allows rejecting an application with mandatory reason', () => {
    render(<StudentQueueView session={opsSession} />);

    const rejectButtons = screen.getAllByText('Reject');
    fireEvent.click(rejectButtons[0]);

    expect(screen.getByText('Reject Student Application')).toBeDefined();

    const textarea = screen.getByPlaceholderText(/Expired ID card, blurred name/i);
    fireEvent.change(textarea, { target: { value: 'ID card expired in 2024.' } });

    const confirmRejectBtn = screen.getByText('Confirm Rejection');
    fireEvent.click(confirmRejectBtn);

    expect(
      screen.getByText(/Rejected student verification for/i)
    ).toBeDefined();
  });
});

