// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { PrivacySettings, ExportJob } from '@onebridge/api-contracts';
import { PrivacySettingsApp } from './PrivacySettingsApp';
import { apiClient } from '../../api-client';

const mockSettings: PrivacySettings = {
  profileVisibility: 'members',
  indexable: false,
  appearInSearch: true,
  whoCanMessage: 'everyone',
  whoCanRequestCall: 'nobody',
  readReceipts: true,
  showOnline: true,
  showFollowLists: true,
};

const mockExport: ExportJob = {
  id: 'exp_123456',
  status: 'ready',
  requestedAt: '2026-10-29T10:00:00.000Z',
  readyAt: '2026-10-29T10:00:05.000Z',
  downloadUrl: '/me/exports/exp_123456/download',
  expiresAt: '2026-11-05T10:00:00.000Z',
};

describe('N10 PrivacySettingsApp', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders privacy settings and handles saving updates', async () => {
    vi.spyOn(apiClient, 'getPrivacySettings').mockResolvedValue(mockSettings);
    vi.spyOn(apiClient, 'listDataExports').mockResolvedValue({ items: [mockExport] });
    const updateSpy = vi.spyOn(apiClient, 'updatePrivacySettings').mockResolvedValue({
      ...mockSettings,
      showOnline: false,
    });

    render(<PrivacySettingsApp />);

    await waitFor(() => {
      expect(screen.getByText('Privacy & Data Rights')).toBeDefined();
    });

    expect(screen.getByText('exp_123456')).toBeDefined();

    // Toggle showOnline
    const presenceCheckbox = screen.getByLabelText(/Show when I am online/);
    fireEvent.click(presenceCheckbox);

    const saveBtn = screen.getByText('Save Preferences');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          showOnline: false,
        })
      );
      expect(screen.getByText('Privacy preferences updated successfully.')).toBeDefined();
    });
  });

  it('submits a DPDP statutory grievance and displays acknowledgment receipt', async () => {
    vi.spyOn(apiClient, 'getPrivacySettings').mockResolvedValue(mockSettings);
    vi.spyOn(apiClient, 'listDataExports').mockResolvedValue({ items: [] });
    const grievanceSpy = vi.spyOn(apiClient, 'submitGrievance').mockResolvedValue({
      id: 'GRV-2026-ABC123',
      acknowledgedBy: '2026-10-30T10:00:00.000Z',
    });

    render(<PrivacySettingsApp />);

    await waitFor(() => {
      expect(screen.getByText('DPDP Grievance Redressal')).toBeDefined();
    });

    const textarea = screen.getByPlaceholderText(/Describe the nature of your grievance/);
    fireEvent.change(textarea, {
      target: { value: 'Requesting erasure of obsolete test records.' },
    });

    const submitBtn = screen.getByText('Submit Grievance');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(grievanceSpy).toHaveBeenCalledWith(
        'privacy',
        'Requesting erasure of obsolete test records.'
      );
      expect(screen.getByText('Statutory Acknowledgment Recorded')).toBeDefined();
      expect(screen.getByText('GRV-2026-ABC123')).toBeDefined();
    });
  });
});
