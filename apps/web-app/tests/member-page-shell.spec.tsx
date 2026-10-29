// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemberPageShell } from '../src/features/profile/MemberPageShell';
import { apiClient } from '../src/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

describe('MemberPageShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders notifications link with unread count badge', async () => {
    vi.spyOn(apiClient, 'getAccessToken').mockReturnValue('test-token');
    vi.spyOn(apiClient, 'silentRefresh').mockResolvedValue('test-token');
    vi.spyOn(apiClient, 'getMe').mockResolvedValue({
      person: { id: 'p1', name: 'Ravi Teja' },
      activeTenant: { id: 'tenant-1', role: 'member' },
    });

    vi.spyOn(apiClient, 'getUnreadNotificationCount').mockResolvedValue({ count: 5 });

    render(
      <MemberPageShell>
        {(session) => <div>Welcome {session.name}</div>}
      </MemberPageShell>
    );

    await waitFor(() => {
      const notifBtn = screen.getByTestId('member-shell-notifications-btn');
      expect(notifBtn).toBeDefined();
      expect(notifBtn.getAttribute('href')).toBe('/notifications');
      expect(screen.getByText('5')).toBeDefined();
      expect(screen.getByText('Welcome Ravi Teja')).toBeDefined();
    });
  });
});
