import { describe, it, expect } from 'vitest';
import type { Post, PostInput } from '../packages/api-contracts/src/index';

describe('Social API Contracts: Reposts, Polls, CTAs, and Feed Tabs', () => {
  it('includes repost, poll, and actionCta fields in Post contract', () => {
    // Strict compile-time typing test
    const mockPost: Post = {
      id: 'post-1',
      authorType: 'member',
      authorId: 'member-1',
      authorName: 'Sandeep Bodapudi',
      authorHandle: 'sandeep',
      isVerifiedAuthor: true,
      type: 'update',
      text: 'Test update',
      visibility: 'public',
      status: 'published',
      allowComments: true,
      commentCount: 0,
      reactionCounts: { like: 0, insightful: 0, celebrate: 0 },
      createdAt: new Date().toISOString(),
      repostOfPostId: 'orig-post-1',
      repostType: 'quote',
      repostComment: 'Great insight!',
      repostCount: 5,
      poll: {
        question: 'Which market are you expanding to next quarter?',
        options: [
          { id: 'opt-1', text: 'Southeast Asia', votes: 12 },
          { id: 'opt-2', text: 'Middle East (GCC)', votes: 24 },
        ],
        totalVotes: 36,
      },
      actionCta: {
        type: 'request_quote',
        label: 'Request Quotation',
      },
    };

    expect(mockPost.repostCount).toBe(5);
    expect(mockPost.repostType).toBe('quote');
    expect(mockPost.poll?.totalVotes).toBe(36);
    expect(mockPost.actionCta?.type).toBe('request_quote');
  });

  it('includes poll and actionCta options in PostInput contract', () => {
    const input: PostInput = {
      type: 'update',
      text: 'New product line launch',
      repostOfPostId: 'orig-post-2',
      repostComment: 'Check this out',
      poll: {
        question: 'Preferred delivery model?',
        options: ['Direct Courier', 'Hub Pickup'],
        durationDays: 7,
      },
      actionCta: {
        type: 'book_call',
        label: 'Schedule a Call',
      },
    };

    expect(input.poll?.question).toBe('Preferred delivery model?');
    expect(input.actionCta?.type).toBe('book_call');
  });
});
