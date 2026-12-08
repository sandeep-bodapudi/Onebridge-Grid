// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { apiClient } from '../../api-client';
import { SupportAccessPanel } from './SupportAccessPanel';

const pending = { id: 'req_1', reason: 'Card will not publish', status: 'pending' as const, createdAt: '2026-12-08T10:00:00Z' };

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  apiClient.clear();
});

describe('SupportAccessPanel', () => {
  it('shows nothing when support has not asked', async () => {
    const list = vi.spyOn(apiClient, 'listSupportRequests').mockResolvedValue([]);
    const { container } = render(<SupportAccessPanel tenantId="company_a" />);
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });

  it('lets the owner allow a request', async () => {
    vi.spyOn(apiClient, 'listSupportRequests').mockResolvedValue([pending]);
    const answer = vi.spyOn(apiClient, 'answerSupportRequest').mockResolvedValue(undefined);
    render(<SupportAccessPanel tenantId="company_a" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
    expect(answer).toHaveBeenCalledWith('company_a', 'req_1', 'approve');
  });
});

describe('support view token', () => {
  const token = (exp: number) => `h.${btoa(JSON.stringify({ impersonationSessionId: 's', tenantId: 'company_a', exp }))}.sig`;

  it('is never replaced by a refresh with the viewer\'s own cookie', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const live = token(Math.floor(Date.now() / 1000) + 600);
    apiClient.startSupportView(live);
    expect(await apiClient.silentRefresh()).toBe(live);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('ends when its time is up', async () => {
    apiClient.startSupportView(token(Math.floor(Date.now() / 1000) - 1));
    expect(apiClient.getSupportView()).toBeNull();
  });
});
