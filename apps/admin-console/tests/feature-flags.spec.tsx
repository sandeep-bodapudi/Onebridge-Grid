// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FeatureFlagsView } from '../src/FeatureFlagsView';
import type { OpsSession } from '../src/types';
import { opsApi } from '../src/ops-api';
import { DEFAULT_FLAGS } from './fixtures/ops-data';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('../src/ops-api', () => ({
  LOAD_FAILED: 'Could not load. Try again.',
  opsApi: { listFeatureFlags: vi.fn(), setFeatureFlag: vi.fn() },
}));

describe('F25 Runtime Feature Flags UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // A stand-in server: what is saved is what the next list returns.
    let flags = DEFAULT_FLAGS.map((f) => ({ ...f }));
    vi.mocked(opsApi.listFeatureFlags).mockImplementation(async () => flags.map((f) => ({ ...f })));
    vi.mocked(opsApi.setFeatureFlag).mockImplementation(async (key, data) => {
      const saved = { description: '', ...data, key, updatedBy: 'server', updatedAt: new Date().toISOString() };
      flags = flags.some((f) => f.key === key) ? flags.map((f) => (f.key === key ? saved : f)) : [...flags, saved];
    });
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

  it('renders feature flags list for super_admin', async () => {
    render(<FeatureFlagsView session={superAdminSession} />);
    await screen.findByText('payment_after_first_card');

    expect(screen.getByText('Runtime Feature Flags')).toBeDefined();
    expect(screen.getByText('payment_after_first_card')).toBeDefined();
    expect(screen.getByText('nfc_metal_preview')).toBeDefined();
  });

  it('filters flags by search term', async () => {
    render(<FeatureFlagsView session={superAdminSession} />);
    await screen.findByText('payment_after_first_card');

    const searchInput = screen.getByPlaceholderText(/search flags by key or description/i);
    fireEvent.change(searchInput, { target: { value: 'metal' } });

    expect(screen.getByText('nfc_metal_preview')).toBeDefined();
    expect(screen.queryByText('payment_after_first_card')).toBeNull();
  });

  it('toggles a feature flag state', async () => {
    render(<FeatureFlagsView session={superAdminSession} />);
    await screen.findByText('payment_after_first_card');

    const first = () => screen.getAllByRole('switch')[0];
    expect(first().getAttribute('aria-checked')).toBe('true');

    fireEvent.click(first());
    await waitFor(() => {
      expect(first().getAttribute('aria-checked')).toBe('false');
    });
  });

  it('opens create modal and adds a new flag', async () => {
    render(<FeatureFlagsView session={superAdminSession} />);
    await screen.findByText('payment_after_first_card');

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

    expect(screen.getByText('This section needs another role')).toBeDefined();
    expect(screen.queryByText('Runtime Feature Flags')).toBeNull();
  });
});
