'use client';

import React, { useState } from 'react';
import type { Post } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface PollData {
  question: string;
  options: PollOption[];
  closesAt?: string;
  totalVotes: number;
  userVotedOptionId?: string;
}

export interface PollCardProps {
  postId: string;
  poll: PollData;
  onVoted?: (updatedPost: Post) => void;
}

export const PollCard: React.FC<PollCardProps> = ({ postId, poll, onVoted }) => {
  const [selectedOptionId, setSelectedOptionId] = useState<string | undefined>(
    poll.userVotedOptionId
  );
  const [options, setOptions] = useState<PollOption[]>(poll.options);
  const [totalVotes, setTotalVotes] = useState<number>(poll.totalVotes || 0);
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isClosed = poll.closesAt ? new Date(poll.closesAt) <= new Date() : false;
  const hasVoted = Boolean(selectedOptionId);

  const handleVote = async (optionId: string) => {
    if (hasVoted || isClosed || isVoting) return;

    setIsVoting(true);
    setError(null);

    // Optimistic update
    setSelectedOptionId(optionId);
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt))
    );
    setTotalVotes((prev) => prev + 1);

    try {
      const updatedPost = await apiClient.votePoll(postId, optionId);
      if (updatedPost.poll) {
        setOptions(updatedPost.poll.options);
        setTotalVotes(updatedPost.poll.totalVotes);
        setSelectedOptionId(updatedPost.poll.userVotedOptionId || optionId);
      }
      onVoted?.(updatedPost);
    } catch (err: unknown) {
      // Rollback on failure
      setSelectedOptionId(undefined);
      setOptions(poll.options);
      setTotalVotes(poll.totalVotes);
      setError(err instanceof Error ? err.message : 'Failed to cast vote');
    } finally {
      setIsVoting(false);
    }
  };

  // Remaining duration formatting
  let durationText = 'Poll open';
  if (isClosed) {
    durationText = 'Final results';
  } else if (poll.closesAt) {
    const diffMs = new Date(poll.closesAt).getTime() - new Date().getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    durationText = diffDays > 1 ? `${diffDays} days left` : `${Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)))}h left`;
  }

  return (
    <div
      role="region"
      aria-label="Interactive poll"
      className="bg-surface border border-line rounded-xl p-4 my-3 text-ink"
    >
      {/* Poll Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <h4 className="text-sm font-semibold text-muted leading-snug">{poll.question}</h4>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-selected text-muted border border-line shrink-0">
          Poll
        </span>
      </div>

      {/* Options List */}
      <div className="space-y-2 mb-3">
        {options.map((option) => {
          const isSelected = selectedOptionId === option.id;
          const percentage =
            totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;

          if (hasVoted || isClosed) {
            // Results Display with Progress Fill
            return (
              <div
                key={option.id}
                className={`relative overflow-hidden rounded-lg border p-3 min-h-[44px] flex items-center justify-between text-xs transition-all ${
                  isSelected
                    ? 'border-line bg-surface'
                    : 'border-line bg-surface'
                }`}
              >
                {/* Progress bar background fill */}
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-500 rounded-l-lg ${
                    isSelected ? 'bg-action/25' : 'bg-selected'
                  }`}
                  style={{ width: `${percentage}%` }}
                />

                {/* Option text and selected indicator */}
                <div className="relative z-10 flex items-center gap-2 max-w-[70%]">
                  <span
                    className={`font-medium ${
                      isSelected ? 'text-ink font-bold' : 'text-muted'
                    }`}
                  >
                    {option.text}
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold bg-action text-ink">
                      Your vote
                    </span>
                  )}
                </div>

                {/* Percentage & Vote Count */}
                <div className="relative z-10 flex items-center gap-2 text-right">
                  <span className="text-[11px] text-muted">({option.votes})</span>
                  <span
                    className={`font-bold text-xs ${
                      isSelected ? 'text-ink' : 'text-muted'
                    }`}
                  >
                    {percentage}%
                  </span>
                </div>
              </div>
            );
          }

          // Active Voting Buttons
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => handleVote(option.id)}
              disabled={isVoting}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-line bg-surface hover:border-line hover:bg-selected text-xs text-left transition-colors min-h-[44px] group"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-full border border-line group-hover:border-line flex items-center justify-center shrink-0">
                  <span className="w-2 h-2 rounded-full bg-transparent group-hover:bg-action-hover" />
                </span>
                <span className="text-muted font-medium group-hover:text-ink">
                  {option.text}
                </span>
              </div>
              <span className="text-[11px] text-muted group-hover:text-muted">Vote</span>
            </button>
          );
        })}
      </div>

      {error && <p className="text-xs text-status-lost-text mb-2">{error}</p>}

      {/* Poll Metadata Footer */}
      <div className="flex items-center justify-between text-[11px] text-muted pt-2 border-t border-line">
        <div className="flex items-center gap-2">
          <span>{totalVotes} total {totalVotes === 1 ? 'vote' : 'votes'}</span>
          <span>•</span>
          <span>{durationText}</span>
        </div>
        {hasVoted && <span className="text-ink font-semibold">Vote recorded</span>}
      </div>
    </div>
  );
};
