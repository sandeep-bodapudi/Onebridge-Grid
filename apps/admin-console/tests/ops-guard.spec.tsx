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

    expect(screen.getByText('Sign in to the ops console')).toBeDefined();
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

    expect(screen.getByText('You do not have access')).toBeDefined();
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

    expect(screen.getByText('Finish your second step')).toBeDefined();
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

    expect(screen.getByText('This section needs another role')).toBeDefined();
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
    expect(screen.getByText(/Signed in with a second step/)).toBeDefined();
  });
});

describe('Ops menu at launch', () => {
  it('hides NFC orders and student review while their switches are off, and uses no emoji', async () => {
    const { visibleNav } = await import('../src/OpsShell');
    expect(visibleNav([]).map((i) => i.label)).toEqual([
      'Business verification',
      'Companies',
      'Feature switches',
      'Message delivery',
      'Support access',
    ]);
    expect(visibleNav(['nfc_orders', 'student_plan'])).toHaveLength(7);
  });
});
