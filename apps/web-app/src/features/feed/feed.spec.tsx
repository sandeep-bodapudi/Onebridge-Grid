// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';
import { PollCard } from './PollCard';
import { RepostModal } from './RepostModal';
import { DocumentCarousel } from './DocumentCarousel';
import { LeftProfileRail } from './LeftProfileRail';
import { FeedPage } from './FeedPage';
import { apiClient } from '../../api-client';
import type { Post } from '@onebridge/api-contracts';

describe('N05 Posts & Feed UI Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('PostComposer', () => {
    it('displays contact info warning and disables publish button when phone number is typed', () => {
      render(<PostComposer onPostCreated={vi.fn()} />);

      const textarea = screen.getByLabelText('Post content');
      const submitBtn = screen.getByRole('button', { name: /publish/i });

      // Initially empty -> disabled
      expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

      // Enter text with direct phone number (D-CONTACT)
      fireEvent.change(textarea, { target: { value: 'Call our sales team at 9849012345 for pricing' } });

      // Warning alert should appear
      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText(/Direct contact info detected/i)).toBeDefined();
      expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
    });

    it('displays contact info warning when email address is typed', () => {
      render(<PostComposer onPostCreated={vi.fn()} />);

      const textarea = screen.getByLabelText('Post content');
      const submitBtn = screen.getByRole('button', { name: /publish/i });

      fireEvent.change(textarea, { target: { value: 'Contact us directly at sales@acme.com' } });

      expect(screen.getByRole('alert')).toBeDefined();
      expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
    });

    it('enables publish button when valid business copy without contact info is entered', async () => {
      vi.spyOn(apiClient, 'createPost').mockResolvedValue({
        id: 'post-1',
        authorType: 'member',
        authorId: 'usr-1',
        type: 'update',
        text: 'Excited to announce our new warehouse opening in Bhiwandi!',
        visibility: 'public',
        createdAt: new Date().toISOString(),
      } as unknown as Post);

      render(<PostComposer onPostCreated={vi.fn()} />);

      const textarea = screen.getByLabelText('Post content');
      const submitBtn = screen.getByRole('button', { name: /publish/i });

      fireEvent.change(textarea, {
        target: { value: 'Excited to announce our new warehouse opening in Bhiwandi!' },
      });

      expect(screen.queryByRole('alert')).toBeNull();
      expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(apiClient.createPost).toHaveBeenCalledWith(
          expect.objectContaining({
            text: 'Excited to announce our new warehouse opening in Bhiwandi!',
            type: 'update',
          }),
          undefined
        );
      });
    });

    it('creates a post with attached poll and action CTA', async () => {
      vi.spyOn(apiClient, 'createPost').mockResolvedValue({
        id: 'post-poll-cta',
        type: 'update',
        text: 'Quarterly steel procurement outlook for Western India.',
        createdAt: new Date().toISOString(),
      } as unknown as Post);

      render(<PostComposer onPostCreated={vi.fn()} />);

      const textarea = screen.getByLabelText('Post content');
      fireEvent.change(textarea, {
        target: { value: 'Quarterly steel procurement outlook for Western India.' },
      });

      // Toggle Poll
      const pollBtn = screen.getByRole('button', { name: /\+ poll/i });
      fireEvent.click(pollBtn);

      const questionInput = screen.getByLabelText('Poll question');
      fireEvent.change(questionInput, {
        target: { value: 'Which grade of rebar are you purchasing most this quarter?' },
      });

      const opt1 = screen.getByLabelText('Poll option 1');
      const opt2 = screen.getByLabelText('Poll option 2');
      fireEvent.change(opt1, { target: { value: 'Fe 500D' } });
      fireEvent.change(opt2, { target: { value: 'Fe 550D' } });

      // Toggle Action CTA
      const ctaBtn = screen.getByRole('button', { name: /\+ action cta/i });
      fireEvent.click(ctaBtn);

      const ctaLabelInput = screen.getByLabelText('CTA button label');
      fireEvent.change(ctaLabelInput, { target: { value: 'Get Steel Quotes' } });

      const submitBtn = screen.getByRole('button', { name: /publish/i });
      expect((submitBtn as HTMLButtonElement).disabled).toBe(false);
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(apiClient.createPost).toHaveBeenCalledWith(
          expect.objectContaining({
            text: 'Quarterly steel procurement outlook for Western India.',
            poll: expect.objectContaining({
              question: 'Which grade of rebar are you purchasing most this quarter?',
              options: ['Fe 500D', 'Fe 550D'],
            }),
            actionCta: expect.objectContaining({
              label: 'Get Steel Quotes',
            }),
          }),
          undefined
        );
      });
    });
  });

  describe('PostCard', () => {
    it('renders post details, verified author badge, and handles reactions', async () => {
      vi.spyOn(apiClient, 'addReaction').mockResolvedValue(undefined);

      const mockPost = {
        id: 'post-101',
        authorType: 'company' as const,
        authorId: 'org-1',
        authorName: 'Bharat Steel Corp',
        authorHandle: 'bharatsteel',
        isVerifiedAuthor: true,
        type: 'product' as const,
        text: 'New batch of grade 550D TMT rebar ready for dispatch.',
        visibility: 'public' as const,
        status: 'published' as const,
        allowComments: true,
        reactionCounts: { like: 5, celebrate: 2, insightful: 1 },
        commentCount: 3,
        createdAt: new Date().toISOString(),
      };

      render(<PostCard post={mockPost as unknown as Post} />);

      expect(screen.getByText('Bharat Steel Corp')).toBeDefined();
      expect(screen.getByText('Verified')).toBeDefined();
      expect(screen.getByText('New batch of grade 550D TMT rebar ready for dispatch.')).toBeDefined();

      const likeBtn = screen.getByRole('button', { name: /like 5/i });
      fireEvent.click(likeBtn);

      await waitFor(() => {
        expect(apiClient.addReaction).toHaveBeenCalledWith('post-101', 'like');
      });
    });

    it('renders Action CTA button when actionCta is present on the post', () => {
      const mockPostWithCta = {
        id: 'post-cta-1',
        authorType: 'company' as const,
        authorId: 'org-2',
        authorName: 'Precision Engineering Ltd',
        type: 'product' as const,
        text: 'Custom forged flanges and industrial gaskets available with MTC certifications.',
        reactionCounts: { like: 2 },
        actionCta: {
          type: 'request_quote' as const,
          label: 'Request Instant Quote',
          targetUrl: '/network/requirements?type=quote',
        },
        createdAt: new Date().toISOString(),
      };

      render(<PostCard post={mockPostWithCta as unknown as Post} />);

      const ctaBtn = screen.getByRole('link', { name: /request instant quote/i });
      expect(ctaBtn).toBeDefined();
      expect(ctaBtn.getAttribute('href')).toBe('/network/requirements?type=quote');
    });

    it('renders repost attribution and quote comment when post is a repost', () => {
      const mockRepost = {
        id: 'repost-1',
        authorType: 'member' as const,
        authorId: 'usr-1',
        authorName: 'Rajesh Verma',
        type: 'update' as const,
        text: 'Original post text',
        repostOfPostId: 'orig-post-1',
        repostType: 'quote' as const,
        repostComment: 'Strong manufacturing quality from our long-term vendor.',
        originalPost: {
          id: 'orig-post-1',
          authorType: 'company' as const,
          authorId: 'org-1',
          authorName: 'Kalyan Fasteners',
          text: 'Expanded our fastener line to include marine-grade stainless fasteners.',
          createdAt: new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
      };

      render(<PostCard post={mockRepost as unknown as Post} />);

      expect(screen.getAllByText(/Rajesh Verma/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/reposted this/i)).toBeDefined();
      expect(screen.getByText('Strong manufacturing quality from our long-term vendor.')).toBeDefined();
      expect(screen.getByText('Kalyan Fasteners')).toBeDefined();
    });
  });

  describe('PollCard', () => {
    it('renders poll question, options, and casts a vote when an option is clicked', async () => {
      const mockPostUpdated = {
        id: 'post-poll-1',
        poll: {
          question: 'What is your primary freight mode for inter-state cargo?',
          options: [
            { id: 'opt-road', text: 'Road Transport', votes: 11 },
            { id: 'opt-rail', text: 'Dedicated Rail Freight', votes: 4 },
          ],
          totalVotes: 15,
          userVotedOptionId: 'opt-road',
        },
      } as unknown as Post;

      vi.spyOn(apiClient, 'votePoll').mockResolvedValue(mockPostUpdated);

      const pollData = {
        question: 'What is your primary freight mode for inter-state cargo?',
        options: [
          { id: 'opt-road', text: 'Road Transport', votes: 10 },
          { id: 'opt-rail', text: 'Dedicated Rail Freight', votes: 4 },
        ],
        totalVotes: 14,
      };

      render(<PollCard postId="post-poll-1" poll={pollData} />);

      expect(screen.getByText('What is your primary freight mode for inter-state cargo?')).toBeDefined();
      expect(screen.getByText('Road Transport')).toBeDefined();
      expect(screen.getByText('Dedicated Rail Freight')).toBeDefined();

      // Click voting button for Road Transport
      const roadVoteBtn = screen.getByRole('button', { name: /Road Transport/i });
      fireEvent.click(roadVoteBtn);

      await waitFor(() => {
        expect(apiClient.votePoll).toHaveBeenCalledWith('post-poll-1', 'opt-road');
      });

      // After voting, percentages should appear
      await waitFor(() => {
        expect(screen.getByText(/Your vote/i)).toBeDefined();
        expect(screen.getByText(/73%/i)).toBeDefined();
      });
    });
  });

  describe('RepostModal', () => {
    it('detects contact info in quote commentary and blocks submission', () => {
      const mockPost = {
        id: 'post-1',
        authorName: 'Bharat Steel',
        text: 'New factory opening next month in Gujarat.',
        createdAt: new Date().toISOString(),
      } as unknown as Post;

      render(<RepostModal isOpen={true} onClose={vi.fn()} post={mockPost} />);

      // Switch to Quote tab
      const quoteTab = screen.getByRole('button', { name: /quote post/i });
      fireEvent.click(quoteTab);

      const commentInput = screen.getByLabelText('Quote commentary');
      const submitBtn = screen.getByRole('button', { name: /quote & repost/i });

      // Initially empty -> disabled
      expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

      // Type text containing phone number
      fireEvent.change(commentInput, {
        target: { value: 'Great deal! Reach me at 9849012345 for bulk purchase.' },
      });

      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText(/Direct contact info detected/i)).toBeDefined();
      expect((submitBtn as HTMLButtonElement).disabled).toBe(true);
    });

    it('submits instant repost without comment when confirmed', async () => {
      vi.spyOn(apiClient, 'repostPost').mockResolvedValue({
        id: 'repost-instant-1',
        createdAt: new Date().toISOString(),
      } as unknown as Post);

      const mockClose = vi.fn();
      const mockPost = {
        id: 'post-1',
        authorName: 'Bharat Steel',
        text: 'New factory opening next month in Gujarat.',
        createdAt: new Date().toISOString(),
      } as unknown as Post;

      render(<RepostModal isOpen={true} onClose={mockClose} post={mockPost} />);

      const confirmBtn = screen.getByRole('button', { name: /confirm repost/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(apiClient.repostPost).toHaveBeenCalledWith('post-1', undefined, undefined);
        expect(mockClose).toHaveBeenCalled();
      });
    });
  });

  describe('DocumentCarousel', () => {
    it('renders document title, page numbers, and navigates between slides', () => {
      render(
        <DocumentCarousel
          documentUrl="https://example.com/spec.pdf"
          title="TMT Steel Grade Dossier"
          pageCount={4}
        />
      );

      expect(screen.getByText('TMT Steel Grade Dossier')).toBeDefined();
      expect(screen.getByText(/Page 1 of 4/i)).toBeDefined();

      const nextBtn = screen.getByRole('button', { name: /next page/i });
      fireEvent.click(nextBtn);

      expect(screen.getByText(/Page 2 of 4/i)).toBeDefined();

      const prevBtn = screen.getByRole('button', { name: /previous page/i });
      fireEvent.click(prevBtn);

      expect(screen.getByText(/Page 1 of 4/i)).toBeDefined();
    });
  });

  describe('FeedPage 3-Column Layout & Tab Switching', () => {
    it('renders the 3-column layout and switches feed tabs calling apiClient.getFeed', async () => {
      const mockFeedPage = {
        items: [
          {
            id: 'post-feed-1',
            authorType: 'company' as const,
            authorName: 'Godrej Process Solutions',
            authorHandle: 'godrejps',
            isVerifiedAuthor: true,
            type: 'update' as const,
            text: 'Supplied high pressure heat exchangers to refinery expansion project.',
            createdAt: new Date().toISOString(),
            reactionCounts: { like: 10 },
          },
        ],
        nextCursor: undefined,
      };

      vi.spyOn(apiClient, 'getFeed').mockResolvedValue(mockFeedPage as unknown as Awaited<ReturnType<typeof apiClient.getFeed>>);
      vi.spyOn(apiClient, 'getMyProfile').mockResolvedValue({
        personId: 'p-1',
        name: 'Aarav Sharma',
        handle: 'aaravsharma',
        headline: 'VP Procurement & Supply Chain | OneBridge Grid',
        city: 'Mumbai, MH',
        visibility: 'everyone',
        indexable: true,
        workHistory: [],
        completeness: { done: 100, missing: [] },
      });
      vi.spyOn(apiClient, 'getPostDrafts').mockResolvedValue([]);

      render(<FeedPage />);

      // Verify Left Rail is present
      expect(screen.getByLabelText(/profile and quick navigation/i)).toBeDefined();

      // Nothing invented is shown: no made-up companies, topics, deals or counts
      expect(screen.queryByText(/who to follow|active rfqs & deals|trending topics/i)).toBeNull();
      expect(screen.queryByText(/Tata Steel|MakeInIndia|1,248|500\+|18%/)).toBeNull();
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Aarav Sharma' })).toBeDefined());

      // Initial tab call: 'for_you'
      await waitFor(() => {
        expect(apiClient.getFeed).toHaveBeenCalledWith(undefined, 20, 'for_you');
      });

      // Click 'Opportunities & RFQs' tab
      const oppTab = screen.getByRole('tab', { name: /opportunities & rfqs/i });
      fireEvent.click(oppTab);

      await waitFor(() => {
        expect(apiClient.getFeed).toHaveBeenCalledWith(undefined, 20, 'opportunities');
      });

      // Click 'Following' tab
      const followingTab = screen.getByRole('tab', { name: /following/i });
      fireEvent.click(followingTab);

      await waitFor(() => {
        expect(apiClient.getFeed).toHaveBeenCalledWith(undefined, 20, 'following');
      });
    });
  });
});

describe('Feed profile panel', () => {
  it('asks a person without a profile to create one', async () => {
    vi.spyOn(apiClient, 'getMyProfile').mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }));
    render(<LeftProfileRail />);

    await waitFor(() => expect(screen.getByRole('link', { name: 'Create your profile' })).toBeDefined());
  });

  it('shows no name or counts when the profile cannot be loaded', async () => {
    vi.spyOn(apiClient, 'getMyProfile').mockRejectedValue(new Error('down'));
    render(<LeftProfileRail />);

    await waitFor(() => expect(screen.getByText('Could not load your profile.')).toBeDefined());
    expect(screen.queryByText('Followers')).toBeNull();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });
});
