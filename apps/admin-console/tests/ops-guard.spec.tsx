// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { OpsGuard } from '../src/ops-guard';
import type { OpsSession } from '../src/types';

describe('F25 OpsGuard & Role Enforcement', () => {
  it('blocks unauthenticated visitors and prompts for internal sign-in', () => {
    render(
      <OpsGuard session={null}>
        <div>Protected Ops Data</div>
      </OpsGuard>
    );

    expect(screen.getByText('Operations Sign In Required')).toBeDefined();
    expect(screen.queryByText('Protected Ops Data')).toBeNull();
  });

  it('returns 403 Forbidden when person lacks platform roles', () => {
    const memberSession: OpsSession = {
      personId: 'user-123',
      platformRoles: [],
      mfaVerified: true,
    };

    render(
      <OpsGuard session={memberSession}>
        <div>Protected Ops Data</div>
      </OpsGuard>
    );

    expect(screen.getByText('403 Access Denied')).toBeDefined();
    expect(screen.queryByText('Protected Ops Data')).toBeNull();
  });

  it('blocks ops user when MFA is not verified (mandatory MFA rule)', () => {
    const unverifiedOpsSession: OpsSession = {
      personId: 'ops-1',
      platformRoles: ['ops_reviewer'],
      mfaVerified: false,
    };

    render(
      <OpsGuard session={unverifiedOpsSession}>
        <div>Protected Ops Data</div>
      </OpsGuard>
    );

    expect(screen.getByText('MFA Verification Required')).toBeDefined();
    expect(screen.queryByText('Protected Ops Data')).toBeNull();
  });

  it('blocks user when requiredRole does not match user roles', () => {
    const supportSession: OpsSession = {
      personId: 'ops-2',
      platformRoles: ['support'],
      mfaVerified: true,
    };

    render(
      <OpsGuard session={supportSession} requiredRole="fulfilment">
        <div>NFC Fulfilment Queue</div>
      </OpsGuard>
    );

    expect(screen.getByText('Insufficient Operations Role')).toBeDefined();
    expect(screen.queryByText('NFC Fulfilment Queue')).toBeNull();
  });

  it('renders OpsShell and children when user has valid platform role and verified MFA', () => {
    const validSession: OpsSession = {
      personId: 'ops-admin',
      name: 'Priya Sharma',
      platformRoles: ['ops_reviewer'],
      mfaVerified: true,
    };

    render(
      <OpsGuard session={validSession}>
        <div>Protected Ops Dashboard</div>
      </OpsGuard>
    );

    expect(screen.getByText('OneBridge Ops')).toBeDefined();
    expect(screen.getByText('Protected Ops Dashboard')).toBeDefined();
    expect(screen.getByText('Priya Sharma')).toBeDefined();
    expect(screen.getByText('MFA OK')).toBeDefined();
  });
});
