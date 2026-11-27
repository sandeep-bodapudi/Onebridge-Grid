// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FeatureFlagsView } from '../src/FeatureFlagsView';
import type { OpsSession } from '../src/types';

vi.mock('../src/ops-api', () => ({
  opsApi: {
    listFeatureFlags: vi.fn().mockResolvedValue([]),
    setFeatureFlag: vi.fn().mockResolvedValue(true),
  },
}));

describe('F25 Runtime Feature Flags UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  const superAdminSession: OpsSession = {
    personId: 'admin-super-001',
    name: 'Super Admin',
    email: 'superadmin@onebridge.in',
    platformRoles: ['super_admin'],
    mfaVerified: true,
  };

  const supportSession: OpsSession = {
    personId: 'support-001',
    name: 'Support Agent',
    email: 'support@onebridge.in',
    platformRoles: ['support'],
    mfaVerified: true,
  };

  it('renders feature flags list for super_admin', () => {
    render(<FeatureFlagsView session={superAdminSession} />);

    expect(screen.getByText('Runtime Feature Flags')).toBeDefined();
    expect(screen.getByText('payment_after_first_card')).toBeDefined();
    expect(screen.getByText('nfc_metal_preview')).toBeDefined();
  });

  it('filters flags by search term', () => {
    render(<FeatureFlagsView session={superAdminSession} />);

    const searchInput = screen.getByPlaceholderText(/search flags by key or description/i);
    fireEvent.change(searchInput, { target: { value: 'metal' } });

    expect(screen.getByText('nfc_metal_preview')).toBeDefined();
    expect(screen.queryByText('payment_after_first_card')).toBeNull();
  });

  it('toggles a feature flag state', async () => {
    render(<FeatureFlagsView session={superAdminSession} />);

    const switches = screen.getAllByRole('switch');
    expect(switches[0].getAttribute('aria-checked')).toBe('true');

    fireEvent.click(switches[0]);
    await waitFor(() => {
      expect(switches[0].getAttribute('aria-checked')).toBe('false');
    });
  });

  it('opens create modal and adds a new flag', async () => {
    render(<FeatureFlagsView session={superAdminSession} />);

    const createBtn = screen.getByText(/Create Flag/i);
    fireEvent.click(createBtn);

    expect(screen.getByText('Create Runtime Feature Flag')).toBeDefined();

    const keyInput = screen.getByPlaceholderText('e.g. nfc_wood_preview');
    const descInput = screen.getByPlaceholderText('Explain what this feature flag gates...');

    fireEvent.change(keyInput, { target: { value: 'nfc_wood_preview' } });
    fireEvent.change(descInput, { target: { value: 'Enable natural walnut finish option' } });

    const saveBtn = screen.getByText('Save Flag');
    fireEvent.click(saveBtn);

    expect(await screen.findByText('nfc_wood_preview')).toBeDefined();
  });

  it('restricts access when role is not super_admin', () => {
    render(<FeatureFlagsView session={supportSession} />);

    expect(screen.getByText('Insufficient Operations Role')).toBeDefined();
    expect(screen.queryByText('Runtime Feature Flags')).toBeNull();
  });
});
