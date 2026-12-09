'use client';

import React, { useState } from 'react';
import type { CallRequest, CallTopic } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';

export interface CallRequestModalProps {
  target: {
    type: 'company' | 'member';
    id: string;
    name: string;
  };
  viaCardSeatId?: string;
  branchId?: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (request: CallRequest) => void;
}

const TOPICS: Array<{ value: CallTopic; label: string }> = [
  { value: 'sales_enquiry', label: 'Sales & Pricing' },
  { value: 'product_question', label: 'Product Question' },
  { value: 'support', label: 'Customer Support' },
  { value: 'partnership', label: 'Partnership / Business' },
  { value: 'other', label: 'Other Topic' },
];

const LANGUAGES: Array<{ value: 'en' | 'hi'; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
];

export const CallRequestModal: React.FC<CallRequestModalProps> = ({
  target,
  viaCardSeatId,
  branchId,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [topic, setTopic] = useState<CallTopic>('sales_enquiry');
  const [phone, setPhone] = useState('');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Default to 1 slot: tomorrow 10:00 AM - 10:30 AM
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDateStr = tomorrow.toISOString().split('T')[0];

  const [slots, setSlots] = useState<Array<{ date: string; startTime: string; endTime: string }>>([
    { date: defaultDateStr, startTime: '10:00', endTime: '10:30' },
  ]);

  if (!isOpen) return null;

  const handleAddSlot = () => {
    if (slots.length >= 3) return;
    setSlots([...slots, { date: defaultDateStr, startTime: '14:00', endTime: '14:30' }]);
  };

  const handleRemoveSlot = (index: number) => {
    if (slots.length <= 1) return;
    setSlots(slots.filter((_, i) => i !== index));
  };

  const handleSlotChange = (index: number, field: 'date' | 'startTime' | 'endTime', value: string) => {
    const updated = [...slots];
    updated[index] = { ...updated[index], [field]: value };
    setSlots(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!consent) {
      setError('You must consent to sharing your phone number for callback scheduling.');
      return;
    }

    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('+')) {
      if (formattedPhone.length === 10) {
        formattedPhone = `+91${formattedPhone}`;
      } else {
        formattedPhone = `+${formattedPhone}`;
      }
    }

    // Convert slots to ISO strings
    const isoSlots: Array<{ start: string; end: string }> = [];
    for (const s of slots) {
      try {
        const start = new Date(`${s.date}T${s.startTime}:00`).toISOString();
        const end = new Date(`${s.date}T${s.endTime}:00`).toISOString();
        if (new Date(end) <= new Date(start)) {
          setError('Slot end time must be after slot start time.');
          return;
        }
        isoSlots.push({ start, end });
      } catch {
        setError('Invalid date or time slot.');
        return;
      }
    }

    setLoading(true);
    try {
      const created = await apiClient.createCallRequest({
        to: { type: target.type, id: target.id },
        viaCardSeatId,
        branchId,
        topic,
        slots: isoSlots,
        language,
        phone: formattedPhone,
        note: note.trim() || undefined,
        consent: true,
      });

      if (onSuccess) onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to request call';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-request-modal-title"
    >
      <div className="bg-surface text-ink border border-line rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5 my-8">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 id="call-request-modal-title" className="text-xl font-bold tracking-tight">
              Request a Call
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Schedule a direct callback with {target.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink p-1.5 rounded-lg hover:bg-selected transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="p-3 bg-status-lost-bg border border-line-strong text-status-lost-text text-sm rounded-xl" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label htmlFor="call-topic-select" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              Topic
            </label>
            <select
              id="call-topic-select"
              value={topic}
              onChange={(e) => setTopic(e.target.value as CallTopic)}
              className="w-full bg-surface border border-line rounded-xl px-3 py-2.5 text-ink focus:outline-none focus:border-ink"
            >
              {TOPICS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="call-phone-input" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              Your Phone Number (Confidential)
            </label>
            <input
              id="call-phone-input"
              type="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full bg-surface border border-line rounded-xl px-3 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:border-ink"
            />
            <p className="text-[11px] text-muted mt-1">
              Encrypted at rest with AES-256-GCM. Never shared publicly or logged.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
                Preferred Time Slots (Up to 3)
              </label>
              {slots.length < 3 && (
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="text-xs text-ink hover:underline font-medium"
                >
                  + Add another slot
                </button>
              )}
            </div>
            <div className="space-y-2">
              {slots.map((slot, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-surface p-2.5 rounded-xl border border-line">
                  <input
                    type="date"
                    value={slot.date}
                    onChange={(e) => handleSlotChange(idx, 'date', e.target.value)}
                    className="bg-surface border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-ink"
                  />
                  <input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) => handleSlotChange(idx, 'startTime', e.target.value)}
                    className="bg-surface border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-ink"
                  />
                  <span className="text-muted text-xs">to</span>
                  <input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) => handleSlotChange(idx, 'endTime', e.target.value)}
                    className="bg-surface border border-line rounded-lg px-2 py-1.5 text-xs text-ink focus:outline-none focus:border-ink"
                  />
                  {slots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(idx)}
                      className="text-muted hover:text-status-lost-text text-xs px-1.5 py-1 rounded"
                      aria-label="Remove slot"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="call-language-select" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              Preferred Language
            </label>
            <select
              id="call-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
              className="w-full bg-surface border border-line rounded-xl px-3 py-2.5 text-ink focus:outline-none focus:border-ink"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="call-notes-textarea" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              Note (Optional, max 500 characters)
            </label>
            <textarea
              id="call-notes-textarea"
              maxLength={500}
              rows={2}
              placeholder="What would you like to discuss?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-surface border border-line rounded-xl px-3 py-2 text-ink placeholder:text-muted focus:outline-none focus:border-ink resize-none"
            />
          </div>

          <div className="flex items-start gap-2.5 pt-1">
            <input
              type="checkbox"
              id="call-consent-checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-line bg-surface text-ink focus:ring-action focus:ring-offset-0"
              required
            />
            <label htmlFor="call-consent-checkbox" className="text-xs text-muted leading-tight">
              I consent to sharing my phone number with {target.name} exclusively for the purpose of scheduling and conducting this callback request.
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-line text-sm text-ink hover:bg-selected transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !consent || !phone}
              className="px-5 py-2.5 rounded-xl bg-action text-on-action hover:bg-action-hover transition-colors text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
            >
              {loading ? 'Submitting...' : 'Request Callback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
