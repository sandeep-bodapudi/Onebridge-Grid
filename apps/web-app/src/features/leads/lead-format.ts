import type { LeadSummary } from '@onebridge/api-contracts';

const IST = 'Asia/Kolkata';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

export type LeadStatus = LeadSummary['status'];

export const STATUS_LABEL: Record<LeadStatus, string> = { new: 'New', contacted: 'Contacted', won: 'Won', lost: 'Lost' };
export const LOST_REASONS = ['Price too high', 'No reply', 'Bought elsewhere', 'Other'] as const;

/** The start of today in India, as a time. */
export function startOfIndianDay(now: Date = new Date()): number {
  return Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

export const isOpen = (l: LeadSummary) => l.status === 'new' || l.status === 'contacted';

export function dueState(l: LeadSummary, now: Date = new Date()): 'today' | 'overdue' | 'later' | 'none' {
  if (!l.followUpAt || !isOpen(l)) return 'none';
  const t = new Date(l.followUpAt).getTime();
  const start = startOfIndianDay(now);
  if (t < start) return 'overdue';
  if (t < start + DAY_MS) return 'today';
  return 'later';
}

const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', hour12: true });
const dateFmt = new Intl.DateTimeFormat('en-IN', { timeZone: IST, weekday: 'short', day: 'numeric', month: 'short' });

const clock = (iso: string) =>
  timeFmt
    .format(new Date(iso))
    .replace(/:00(?=\s?[ap]m$)/i, '')
    .replace(/\s?([ap])m$/i, (_m, x: string) => ` ${x.toLowerCase()}m`);

/** "Due today, 4 pm", "Overdue, Tue 8 Dec", "Fri 11 Dec", or "No follow-up date". */
export function dueLabel(l: LeadSummary, now: Date = new Date()): string {
  if (l.status === 'won') return 'Done';
  if (l.status === 'lost') return 'Closed';
  const state = dueState(l, now);
  if (state === 'none' || !l.followUpAt) return 'No follow-up date';
  if (state === 'today') return `Due today, ${clock(l.followUpAt)}`;
  const day = dateFmt.format(new Date(l.followUpAt)).replace(',', '');
  return state === 'overdue' ? `Overdue, ${day}` : `${day}, ${clock(l.followUpAt)}`;
}

/** Where the lead came from, in plain words. */
export function leadVia(l: LeadSummary): string {
  if (l.source === 'company_enquiry') return `From the company website enquiry form${l.sourceTag ? `, ${l.sourceTag}` : ''}`;
  const tag = l.sourceTag ? l.sourceTag.replace(/[_-]+/g, ' ').replace(/(?<![a-z])qr(?![a-z])/gi, 'QR').replace(/(?<![a-z])nfc(?![a-z])/gi, 'NFC') : '';
  const where = tag ? tag.charAt(0).toUpperCase() + tag.slice(1) : l.source === 'qr' ? 'QR code' : l.source === 'nfc' ? 'NFC card' : l.source === 'link' ? 'Shared link' : '';
  const owner = l.ownerName ? `From ${l.ownerName}’s card` : 'From a card';
  return where ? `${owner}, ${where}` : owner;
}

/** A value for <input type="datetime-local"> in India time, from an ISO time. */
export function toInputValue(iso?: string): string {
  if (!iso) return '';
  return new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(0, 16);
}

/** The ISO time for a datetime-local value read as India time. */
export function fromInputValue(value: string): string | null {
  if (!value) return null;
  const t = new Date(`${value}:00+05:30`);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

export function phoneDigits(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function whatsAppUrl(phone: string, firstName: string): string {
  const digits = phoneDigits(phone).replace(/^\+/, '');
  const number = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${number}?text=${encodeURIComponent(`Hi ${firstName}, thank you for connecting.`)}`;
}
