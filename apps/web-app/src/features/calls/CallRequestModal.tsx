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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-request-modal-title"
    >
      <div className="bg-[#1f1d1f] text-[#f2efe9] border border-[#333133] rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5 my-8">
        <div className="flex items-center justify-between border-b border-[#333133] pb-3">
          <div>
            <h2 id="call-request-modal-title" className="text-xl font-bold tracking-tight">
              Request a Call
            </h2>
            <p className="text-xs text-[#a39fa2] mt-0.5">
              Schedule a direct callback with {target.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#a39fa2] hover:text-[#f2efe9] p-1.5 rounded-lg hover:bg-[#2b292b] transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-950/50 border border-red-800 text-red-200 text-sm rounded-xl" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label htmlFor="call-topic-select" className="block text-xs font-semibold uppercase tracking-wider text-[#a39fa2] mb-1.5">
              Topic
            </label>
            <select
              id="call-topic-select"
              value={topic}
              onChange={(e) => setTopic(e.target.value as CallTopic)}
              className="w-full bg-[#131213] border border-[#3e3c3e] rounded-xl px-3 py-2.5 text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
            >
              {TOPICS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="call-phone-input" className="block text-xs font-semibold uppercase tracking-wider text-[#a39fa2] mb-1.5">
              Your Phone Number (Confidential)
            </label>
            <input
              id="call-phone-input"
              type="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full bg-[#131213] border border-[#3e3c3e] rounded-xl px-3 py-2.5 text-[#f2efe9] placeholder-[#6b676a] focus:outline-none focus:border-[#f37021]"
            />
            <p className="text-[11px] text-[#858084] mt-1">
              Encrypted at rest with AES-256-GCM. Never shared publicly or logged.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#a39fa2]">
                Preferred Time Slots (Up to 3)
              </label>
              {slots.length < 3 && (
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="text-xs text-[#f37021] hover:underline font-medium"
                >
                  + Add another slot
                </button>
              )}
            </div>
            <div className="space-y-2">
              {slots.map((slot, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-[#171617] p-2.5 rounded-xl border border-[#2e2c2e]">
                  <input
                    type="date"
                    value={slot.date}
                    onChange={(e) => handleSlotChange(idx, 'date', e.target.value)}
                    className="bg-[#1f1d1f] border border-[#3e3c3e] rounded-lg px-2 py-1.5 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
                  />
                  <input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) => handleSlotChange(idx, 'startTime', e.target.value)}
                    className="bg-[#1f1d1f] border border-[#3e3c3e] rounded-lg px-2 py-1.5 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
                  />
                  <span className="text-[#a39fa2] text-xs">to</span>
                  <input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) => handleSlotChange(idx, 'endTime', e.target.value)}
                    className="bg-[#1f1d1f] border border-[#3e3c3e] rounded-lg px-2 py-1.5 text-xs text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
                  />
                  {slots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(idx)}
                      className="text-[#a39fa2] hover:text-red-400 text-xs px-1.5 py-1 rounded"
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
            <label htmlFor="call-language-select" className="block text-xs font-semibold uppercase tracking-wider text-[#a39fa2] mb-1.5">
              Preferred Language
            </label>
            <select
              id="call-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
              className="w-full bg-[#131213] border border-[#3e3c3e] rounded-xl px-3 py-2.5 text-[#f2efe9] focus:outline-none focus:border-[#f37021]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="call-notes-textarea" className="block text-xs font-semibold uppercase tracking-wider text-[#a39fa2] mb-1.5">
              Note (Optional, max 500 characters)
            </label>
            <textarea
              id="call-notes-textarea"
              maxLength={500}
              rows={2}
              placeholder="What would you like to discuss?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-[#131213] border border-[#3e3c3e] rounded-xl px-3 py-2 text-[#f2efe9] placeholder-[#6b676a] focus:outline-none focus:border-[#f37021] resize-none"
            />
          </div>

          <div className="flex items-start gap-2.5 pt-1">
            <input
              type="checkbox"
              id="call-consent-checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-[#3e3c3e] bg-[#131213] text-[#f37021] focus:ring-[#f37021] focus:ring-offset-0"
              required
            />
            <label htmlFor="call-consent-checkbox" className="text-xs text-[#a39fa2] leading-tight">
              I consent to sharing my phone number with {target.name} exclusively for the purpose of scheduling and conducting this callback request.
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#333133]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-[#3e3c3e] text-sm text-[#f2efe9] hover:bg-[#2b292b] transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !consent || !phone}
              className="px-5 py-2.5 rounded-xl bg-[#f37021] text-[#131213] hover:bg-[#ff7d2e] transition-colors text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
            >
              {loading ? 'Submitting...' : 'Request Callback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
