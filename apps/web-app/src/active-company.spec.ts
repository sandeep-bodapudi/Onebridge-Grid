import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiClient } from './api-client';

const reply = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

describe('the active company', () => {
  afterEach(() => {
    apiClient.clear();
    vi.unstubAllGlobals();
  });

  it('is taken from the profile, so a page opened directly can ask for billing', async () => {
    const fetchMock = vi.fn((url: string) => reply(url.endsWith('/me') ? { activeTenant: { tenantId: 't_1' } } : []));
    vi.stubGlobal('fetch', fetchMock);
    apiClient.setAccessToken('token');

    await apiClient.getMe();
    await apiClient.listInvoices();

    const init = (fetchMock.mock.calls[1] as unknown as [string, { headers: Record<string, string> }])[1];
    expect(init.headers['X-Tenant-Id']).toBe('t_1');
  });
});
