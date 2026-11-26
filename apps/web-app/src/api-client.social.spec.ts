import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from './api-client';

describe('apiClient social extensions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('passes tab parameter to /feed', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [], nextCursor: undefined }),
    } as Response);

    await apiClient.getFeed(undefined, 20, 'opportunities');

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/feed?limit=20&tab=opportunities'),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('calls /posts/{id}/repost with comment payload', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'repost-123', repostOfPostId: 'orig-456' }),
    } as Response);

    const res = await apiClient.repostPost('orig-456', 'Solid work!');
    expect(res.id).toBe('repost-123');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/posts/orig-456/repost'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ comment: 'Solid work!' }),
      })
    );
  });

  it('calls /posts/{id}/poll/vote with optionId', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'post-1', poll: { totalVotes: 1 } }),
    } as Response);

    const res = await apiClient.votePoll('post-1', 'opt_1');
    expect(res.poll?.totalVotes).toBe(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/posts/post-1/poll/vote'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ optionId: 'opt_1' }),
      })
    );
  });
});

