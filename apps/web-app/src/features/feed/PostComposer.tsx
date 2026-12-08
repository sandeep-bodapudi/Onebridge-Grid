'use client';

import React, { useState } from 'react';
import { detectContactInfo } from '@onebridge/shared/browser';
import type { PostInput } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface PostComposerProps {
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

const CTA_TYPES: Array<{
  type: 'enquire' | 'request_quote' | 'book_call' | 'view_catalogue';
  label: string;
  defaultText: string;
}> = [
  { type: 'request_quote', label: 'Request Quote', defaultText: 'Request Quote' },
  { type: 'enquire', label: 'Enquire / Inquire', defaultText: 'Enquire Now' },
  { type: 'book_call', label: 'Book Call / Meeting', defaultText: 'Book a Meeting' },
  { type: 'view_catalogue', label: 'View Catalogue', defaultText: 'View Catalogue' },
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
  const [documentUrl, setDocumentUrl] = useState('');

  // Rich attachment toggles
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollDurationDays, setPollDurationDays] = useState(3);

  const [showCtaCreator, setShowCtaCreator] = useState(false);
  const [ctaType, setCtaType] = useState<'enquire' | 'request_quote' | 'book_call' | 'view_catalogue'>(
    'request_quote'
  );
  const [ctaLabel, setCtaLabel] = useState('Request Quote');
  const [ctaTargetUrl, setCtaTargetUrl] = useState('');

  const [showDocumentInput, setShowDocumentInput] = useState(false);
  const [showMediaInput, setShowMediaInput] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live Contact Info Detection across all inputs
  const textContactCheck = detectContactInfo(text);
  const pollQCheck = showPollCreator ? detectContactInfo(pollQuestion) : { hasContactInfo: false };
  const pollOptsCheck = showPollCreator
    ? pollOptions.some((opt) => detectContactInfo(opt).hasContactInfo)
    : false;

  const hasContactInfo =
    textContactCheck.hasContactInfo || pollQCheck.hasContactInfo || pollOptsCheck;

  // Poll options helpers
  const handlePollOptionChange = (idx: number, val: string) => {
    setPollOptions((prev) => {
      const copy = [...prev];
      copy[idx] = val;
      return copy;
    });
  };

  const addPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions((prev) => [...prev, '']);
    }
  };

  const removePollOption = (idx: number) => {
    if (pollOptions.length > 2) {
      setPollOptions((prev) => prev.filter((_, i) => i !== idx));
    }
  };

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

      // Assemble Poll if active and valid
      const validPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
      const pollPayload =
        showPollCreator && pollQuestion.trim() && validPollOptions.length >= 2
          ? {
              question: pollQuestion.trim(),
              options: validPollOptions,
              durationDays: pollDurationDays,
            }
          : undefined;

      // Assemble Action CTA if active and valid
      const ctaPayload =
        showCtaCreator && ctaLabel.trim()
          ? {
              type: ctaType,
              label: ctaLabel.trim(),
              targetUrl: ctaTargetUrl.trim() || undefined,
            }
          : undefined;

      await apiClient.createPost(
        {
          type,
          text: text.trim(),
          visibility,
          mediaUrls: mediaUrls.length ? mediaUrls : undefined,
          videoUrl: videoUrl.trim() || undefined,
          documentUrl: showDocumentInput && documentUrl.trim() ? documentUrl.trim() : undefined,
          poll: pollPayload,
          actionCta: ctaPayload,
        },
        companyId
      );

      // Reset state
      setText('');
      setMediaUrlsInput('');
      setVideoUrl('');
      setDocumentUrl('');
      setShowPollCreator(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      setShowCtaCreator(false);
      setShowDocumentInput(false);
      setShowMediaInput(false);

      onPostCreated?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish post');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl p-5 mb-6 shadow-md text-white">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-gray-100 flex items-center gap-2">
          <span>✍️</span> Share a business update
        </h2>
        <span className="text-[11px] text-gray-400">Physical-Digital Trust</span>
      </div>

      {/* Post Type Chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {POST_TYPES.map((t) => (
          <button
            key={t.type}
            type="button"
            onClick={() => setType(t.type)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors min-h-[36px] ${
              type === t.type
                ? 'bg-[#F37021] text-[#1B2A4A]'
                : 'bg-[#262626] text-gray-300 hover:bg-[#333333]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Main Textarea */}
        <div>
          <textarea
            aria-label="Post content"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share verified products, industrial capacity, milestone achievements, or hiring news... (Direct phone or email not permitted)"
            rows={4}
            className="w-full bg-[#121212] border border-[#333333] rounded-lg p-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
          />
        </div>

        {/* Contact info warning banner */}
        {hasContactInfo && (
          <div
            role="alert"
            className="p-3 bg-[#421D0F] border border-[#A04E08] text-[#F37021] rounded-lg text-xs font-medium flex items-center gap-2"
          >
            <span className="font-bold">Notice:</span>
            Direct contact info detected. Use chat or request a call instead.
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-950/60 border border-red-800 text-red-300 rounded-lg text-xs">
            {error}
          </div>
        )}

        {/* Rich Attachment Toggles Bar */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <button
            type="button"
            onClick={() => setShowPollCreator((p) => !p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors min-h-[36px] ${
              showPollCreator
                ? 'bg-[#F37021]/20 text-[#F37021] border border-[#F37021]/50'
                : 'bg-[#242424] text-gray-300 hover:bg-[#2F2F2F]'
            }`}
          >
            <span>📊</span>
            <span>{showPollCreator ? 'Remove Poll' : '+ Poll'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCtaCreator((c) => !c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors min-h-[36px] ${
              showCtaCreator
                ? 'bg-[#F37021]/20 text-[#F37021] border border-[#F37021]/50'
                : 'bg-[#242424] text-gray-300 hover:bg-[#2F2F2F]'
            }`}
          >
            <span>🎯</span>
            <span>{showCtaCreator ? 'Remove CTA' : '+ Action CTA'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDocumentInput((d) => !d)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors min-h-[36px] ${
              showDocumentInput
                ? 'bg-[#F37021]/20 text-[#F37021] border border-[#F37021]/50'
                : 'bg-[#242424] text-gray-300 hover:bg-[#2F2F2F]'
            }`}
          >
            <span>📄</span>
            <span>{showDocumentInput ? 'Remove Document' : '+ Document'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMediaInput((m) => !m)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors min-h-[36px] ${
              showMediaInput
                ? 'bg-[#F37021]/20 text-[#F37021] border border-[#F37021]/50'
                : 'bg-[#242424] text-gray-300 hover:bg-[#2F2F2F]'
            }`}
          >
            <span>🖼️</span>
            <span>{showMediaInput ? 'Hide Media' : '+ Photos & Video'}</span>
          </button>
        </div>

        {/* Embedded Poll Creator Drawer */}
        {showPollCreator && (
          <div className="p-4 rounded-xl bg-[#141414] border border-[#333333] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-gray-200 uppercase tracking-wider flex items-center gap-1.5">
                <span>📊</span> Create Interactive Poll
              </h4>
              <select
                aria-label="Poll duration"
                value={pollDurationDays}
                onChange={(e) => setPollDurationDays(Number(e.target.value))}
                className="bg-[#242424] border border-[#3A3A3A] rounded px-2 py-1 text-xs text-gray-200"
              >
                <option value={1}>1 Day</option>
                <option value={3}>3 Days</option>
                <option value={7}>7 Days</option>
                <option value={14}>14 Days</option>
              </select>
            </div>

            <input
              type="text"
              aria-label="Poll question"
              placeholder="Ask a question for industry buyers & suppliers..."
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg px-3 py-2 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
            />

            <div className="space-y-2">
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`Poll option ${idx + 1}`}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => handlePollOptionChange(idx, e.target.value)}
                    className="flex-1 bg-[#1C1C1C] border border-[#383838] rounded-lg px-3 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-[#F37021]"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removePollOption(idx)}
                      aria-label={`Remove option ${idx + 1}`}
                      className="w-7 h-7 rounded text-gray-400 hover:text-red-400 hover:bg-[#2A2A2A] text-xs flex items-center justify-center"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            {pollOptions.length < 4 && (
              <button
                type="button"
                onClick={addPollOption}
                className="text-xs font-semibold text-[#F37021] hover:underline flex items-center gap-1"
              >
                + Add another option (up to 4)
              </button>
            )}
          </div>
        )}

        {/* Embedded Action CTA Creator Drawer */}
        {showCtaCreator && (
          <div className="p-4 rounded-xl bg-[#141414] border border-[#333333] space-y-3">
            <h4 className="text-xs font-bold text-gray-200 uppercase tracking-wider flex items-center gap-1.5">
              <span>🎯</span> Add Action Button
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Action Type</label>
                <select
                  aria-label="CTA action type"
                  value={ctaType}
                  onChange={(e) => {
                    const newType = e.target.value as typeof ctaType;
                    setCtaType(newType);
                    const found = CTA_TYPES.find((c) => c.type === newType);
                    if (found) setCtaLabel(found.defaultText);
                  }}
                  className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg px-3 py-2 text-xs text-gray-100"
                >
                  {CTA_TYPES.map((c) => (
                    <option key={c.type} value={c.type}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-gray-400 mb-1">Button Label</label>
                <input
                  type="text"
                  aria-label="CTA button label"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="e.g. Request Quote"
                  className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg px-3 py-2 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-gray-400 mb-1">
                Target URL or Direct RFQ Link (Optional)
              </label>
              <input
                type="text"
                aria-label="CTA target URL"
                value={ctaTargetUrl}
                onChange={(e) => setCtaTargetUrl(e.target.value)}
                placeholder="https://... or /network/requirements"
                className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg px-3 py-2 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
              />
            </div>
          </div>
        )}

        {/* Embedded Document Attachment Input */}
        {showDocumentInput && (
          <div className="p-3 rounded-xl bg-[#141414] border border-[#333333]">
            <label className="block text-[11px] text-gray-400 mb-1">
              Document Deck / PDF Brochure URL
            </label>
            <input
              type="text"
              aria-label="Document URL"
              value={documentUrl}
              onChange={(e) => setDocumentUrl(e.target.value)}
              placeholder="https://.../product-brochure.pdf"
              className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg px-3 py-2 text-xs text-gray-100 focus:outline-none focus:border-[#F37021]"
            />
          </div>
        )}

        {/* Embedded Media & Video Inputs */}
        {showMediaInput && (
          <div className="p-3 rounded-xl bg-[#141414] border border-[#333333] space-y-2">
            <input
              type="text"
              aria-label="Image URLs"
              value={mediaUrlsInput}
              onChange={(e) => setMediaUrlsInput(e.target.value)}
              placeholder="Image URL (optional)"
              className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg p-2 text-xs text-gray-200"
            />
            <input
              type="text"
              aria-label="Video or YouTube URL"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="YouTube or Video URL (optional)"
              className="w-full bg-[#1C1C1C] border border-[#383838] rounded-lg p-2 text-xs text-gray-200"
            />
          </div>
        )}

        {/* Footer Bar: Visibility & Publish Button */}
        <div className="flex items-center justify-between pt-3 border-t border-[#2D2D2D]">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>Visibility:</span>
            <select
              aria-label="Post visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
              className="bg-[#262626] border border-[#3D3D3D] rounded px-2.5 py-1.5 text-xs text-gray-200"
            >
              <option value="public">Public Network</option>
              <option value="followers">Followers only</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={!text.trim() || hasContactInfo || isSubmitting}
            className="px-6 py-2.5 rounded-lg bg-[#F37021] text-[#1B2A4A] font-bold text-sm hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] transition-all shadow-sm"
          >
            {isSubmitting ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
};
