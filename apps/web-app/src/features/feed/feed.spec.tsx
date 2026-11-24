// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';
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

      const likeBtn = screen.getByRole('button', { name: /👍 5/i });
      fireEvent.click(likeBtn);

      await waitFor(() => {
        expect(apiClient.addReaction).toHaveBeenCalledWith('post-101', 'like');
      });
    });
  });
});
