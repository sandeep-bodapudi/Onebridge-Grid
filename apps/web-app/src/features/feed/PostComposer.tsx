'use client';

import React, { useState } from 'react';
import { detectContactInfo } from '@onebridge/shared';
import type { PostInput } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

interface PostComposerProps {
  onPostCreated?: () => void;
  defaultText?: string;
  defaultType?: PostInput['type'];
  companyId?: string;
}

const POST_TYPES: Array<{ type: PostInput['type']; label: string }> = [
  { type: 'update', label: 'Update' },
  { type: 'product', label: 'Product' },
  { type: 'project', label: 'Project' },
  { type: 'hiring', label: 'Hiring' },
  { type: 'event', label: 'Event' },
  { type: 'certificate', label: 'Certificate' },
];

export const PostComposer: React.FC<PostComposerProps> = ({
  onPostCreated,
  defaultText = '',
  defaultType = 'update',
  companyId,
}) => {
  const [type, setType] = useState<PostInput['type']>(defaultType);
  const [text, setText] = useState(defaultText);
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [mediaUrlsInput, setMediaUrlsInput] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contactCheck = detectContactInfo(text);
  const hasContactInfo = contactCheck.hasContactInfo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || hasContactInfo || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const mediaUrls = mediaUrlsInput
        .split('\n')
        .map((u) => u.trim())
        .filter(Boolean);

      await apiClient.createPost(
        {
          type,
          text: text.trim(),
          visibility,
          mediaUrls: mediaUrls.length ? mediaUrls : undefined,
          videoUrl: videoUrl.trim() || undefined,
        },
        companyId
      );

      setText('');
      setMediaUrlsInput('');
      setVideoUrl('');
      onPostCreated?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish post');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-5 mb-6 shadow-md text-white">
      <h2 className="text-base font-semibold mb-3">Share a business update</h2>

      {/* Post Type Tabs */}
      <div className="flex flex-wrap gap-2 mb-4">
        {POST_TYPES.map((t) => (
          <button
            key={t.type}
            type="button"
            onClick={() => setType(t.type)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors min-h-[36px] ${
              type === t.type
                ? 'bg-[#F37021] text-[#1B2A4A] font-semibold'
                : 'bg-[#262626] text-gray-300 hover:bg-[#333333]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <textarea
            aria-label="Post content"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's happening in your business? (Direct phone or email not permitted)"
            rows={4}
            className="w-full bg-[#121212] border border-[#333333] rounded-lg p-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
          />
        </div>

        {/* Contact info warning banner */}
        {hasContactInfo && (
          <div
            role="alert"
            className="p-3 mb-3 bg-[#421D0F] border border-[#A04E08] text-[#F37021] rounded-lg text-xs font-medium flex items-center gap-2"
          >
            <span className="font-bold">Notice:</span>
            Direct contact info detected. Use chat or request a call instead.
          </div>
        )}

        {error && (
          <div className="p-3 mb-3 bg-red-950/60 border border-red-800 text-red-300 rounded-lg text-xs">
            {error}
          </div>
        )}

        {/* Extra inputs for Media/Video if product or project */}
        {(type === 'product' || type === 'project' || type === 'certificate') && (
          <div className="space-y-2 mb-4">
            <input
              type="text"
              aria-label="Image URLs"
              value={mediaUrlsInput}
              onChange={(e) => setMediaUrlsInput(e.target.value)}
              placeholder="Image URL (optional)"
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2 text-xs text-gray-200"
            />
            <input
              type="text"
              aria-label="Video or YouTube URL"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="YouTube or Video URL (optional)"
              className="w-full bg-[#121212] border border-[#333333] rounded-lg p-2 text-xs text-gray-200"
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[#2D2D2D]">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>Visibility:</span>
            <select
              aria-label="Post visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
              className="bg-[#262626] border border-[#3D3D3D] rounded px-2 py-1 text-xs text-gray-200"
            >
              <option value="public">Public</option>
              <option value="followers">Followers only</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={!text.trim() || hasContactInfo || isSubmitting}
            className="px-5 py-2.5 rounded-lg bg-[#F37021] text-[#1B2A4A] font-semibold text-sm hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] transition-all"
          >
            {isSubmitting ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
};
