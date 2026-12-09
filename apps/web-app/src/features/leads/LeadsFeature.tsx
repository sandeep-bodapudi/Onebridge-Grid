'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Inbox, Phone, MessageCircle } from 'lucide-react';
import { EmptyState, PageHeader, Skeleton, Textarea, formatRelativeTime } from '@onebridge/ui-kit';
import type { LeadNote, LeadSummary } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import {
  LOST_REASONS,
  STATUS_LABEL,
  dueLabel,
  dueState,
  fromInputValue,
  isOpen,
  leadVia,
  phoneDigits,
  toInputValue,
  whatsAppUrl,
  type LeadStatus,
} from './lead-format';

export interface LeadsFeatureProps {
  tenantId: string;
  /** Owners and admins can switch between everyone's leads and their own. */
  canSeeEveryone?: boolean;
  className?: string;
}

type TabId = 'today' | 'overdue' | 'new' | 'contacted' | 'won' | 'lost' | 'all';

const STATUSES: LeadStatus[] = ['new', 'contacted', 'won', 'lost'];

const chipStyle: Record<LeadStatus, string> = {
  new: 'bg-selected text-ink',
  contacted: 'bg-surface text-ink border border-line-strong',
  won: 'bg-status-won-bg text-status-won-text',
  lost: 'bg-status-lost-bg text-status-lost-text',
};

const dotStyle: Record<LeadStatus, string> = {
  new: 'bg-action',
  contacted: 'bg-muted',
  won: 'bg-status-won-text',
  lost: 'bg-status-lost-text',
};

const outlineButton =
  'min-h-[44px] inline-flex items-center justify-center gap-2 rounded-control border border-line-strong bg-surface text-ink text-sm font-bold hover:bg-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40';

/** Leads: follow-ups due first, and one panel to call, message, change the result, write a note and set a reminder. */
export const LeadsFeature: React.FC<LeadsFeatureProps> = ({ tenantId, canSeeEveryone = false, className }) => {
  const [leads, setLeads] = useState<LeadSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<'all' | 'me'>('all');
  const [tab, setTab] = useState<TabId | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const all: LeadSummary[] = [];
      let cursor: string | undefined;
      // 100 at a time, up to 1,000 leads: enough for the counts on the filters.
      for (let page = 0; page < 10; page++) {
        const res = await apiClient.listLeadsPage({ limit: 100, cursor, owner: canSeeEveryone ? scope : undefined }, tenantId);
        all.push(...res.items);
        cursor = res.nextCursor;
        if (!cursor) break;
      }
      setLeads(all);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load leads');
    } finally {
      setLoading(false);
    }
  }, [tenantId, scope, canSeeEveryone]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const now = useMemo(() => new Date(), [leads]);
  const counts = useMemo(() => {
    const c = { today: 0, overdue: 0, new: 0, contacted: 0, won: 0, lost: 0, all: leads.length };
    for (const l of leads) {
      c[l.status] += 1;
      const d = dueState(l, now);
      if (d === 'today') c.today += 1;
      if (d === 'overdue') c.overdue += 1;
    }
    return c;
  }, [leads, now]);

  // Open on the most useful filter: follow-ups due, then overdue, then new, then everything.
  const activeTab: TabId = tab ?? (counts.today > 0 ? 'today' : counts.overdue > 0 ? 'overdue' : counts.new > 0 ? 'new' : 'all');

  const visible = useMemo(() => {
    const byDue = (a: LeadSummary, b: LeadSummary) => new Date(a.followUpAt ?? 0).getTime() - new Date(b.followUpAt ?? 0).getTime();
    switch (activeTab) {
      case 'today':
        return leads.filter((l) => dueState(l, now) === 'today').sort(byDue);
      case 'overdue':
        return leads.filter((l) => dueState(l, now) === 'overdue').sort(byDue);
      case 'all':
        return leads;
      default:
        return leads.filter((l) => l.status === activeTab);
    }
  }, [leads, activeTab, now]);

  const selected = leads.find((l) => l.id === selectedId) ?? null;

  const replace = (updated: LeadSummary) => setLeads((prev) => prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)));

  const tabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: 'today', label: 'Follow up today', count: counts.today },
    ...(counts.overdue > 0 ? [{ id: 'overdue' as TabId, label: 'Overdue', count: counts.overdue }] : []),
    { id: 'new', label: 'New', count: counts.new },
    { id: 'contacted', label: 'Contacted', count: counts.contacted },
    { id: 'won', label: 'Won', count: counts.won },
    { id: 'lost', label: 'Lost', count: counts.lost },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className={className} data-testid="leads-feature">
      <PageHeader
        className="mb-6"
        title="Leads"
        subtitle="Customers who shared their details from a card or your website. Follow up, mark the result, and the lead stays with the company."
        actions={
          canSeeEveryone ? (
            <div role="group" aria-label="Whose leads" className="inline-flex rounded-control border border-line-strong overflow-hidden">
              {(['all', 'me'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={scope === s}
                  onClick={() => {
                    setScope(s);
                    setSelectedId(null);
                  }}
                  className={`min-h-[44px] px-4 text-sm font-bold ${scope === s ? 'bg-ink text-page' : 'bg-surface text-ink hover:bg-selected'}`}
                >
                  {s === 'all' ? 'Everyone’s' : 'Mine'}
                </button>
              ))}
            </div>
          ) : null
        }
      />

      {error ? (
        <div role="alert" className="px-4 py-3 rounded-panel border border-status-lost-text bg-status-lost-bg text-status-lost-text text-sm flex flex-wrap items-center gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="min-h-[44px] font-bold underline">
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={72} />
          ))}
        </div>
      ) : leads.length === 0 ? (
        <EmptyState
          icon={<Inbox className="w-6 h-6" aria-hidden="true" />}
          title="No leads yet"
          description="When a customer taps Share your details on a card, or sends an enquiry from your website, they appear here and you get a WhatsApp message."
        />
      ) : (
        <div className="flex flex-col gap-5">
          <div role="tablist" aria-label="Filter leads" className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setTab(t.id)}
                className={`min-h-[44px] px-4 rounded-full border text-sm font-bold ${
                  activeTab === t.id ? 'bg-ink text-page border-ink' : 'bg-surface text-ink border-line-strong hover:bg-selected'
                }`}
              >
                {t.label} <span className="tabular-nums">{t.count}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap lg:flex-nowrap gap-5 items-start">
            <ul className="flex-[999_1_420px] min-w-0 list-none m-0 p-0 rounded-[14px] border border-line bg-surface overflow-hidden" aria-label="Leads">
              {visible.length === 0 ? (
                <li className="px-5 py-8 text-sm text-center text-muted">Nothing here right now.</li>
              ) : (
                visible.map((l) => {
                  const due = dueState(l, now);
                  const urgent = due === 'today' || due === 'overdue';
                  return (
                    <li key={l.id} className="border-b border-line last:border-b-0">
                      <button
                        type="button"
                        onClick={() => setSelectedId(l.id)}
                        aria-current={selectedId === l.id ? 'true' : undefined}
                        className={`w-full text-left min-h-[64px] flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-selected ${selectedId === l.id ? 'bg-selected' : ''}`}
                      >
                        <span className="flex-1 basis-56 min-w-0 flex flex-col gap-0.5">
                          <span className="text-base font-bold text-ink truncate">{[l.name, l.company].filter(Boolean).join(', ')}</span>
                          <span className="text-sm text-muted truncate">{leadVia(l)}</span>
                        </span>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${chipStyle[l.status]}`}>
                          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${dotStyle[l.status]}`} />
                          {STATUS_LABEL[l.status]}
                        </span>
                        <span className={`text-sm min-w-[120px] sm:text-right ${urgent ? 'font-bold text-ink' : 'text-muted'}`}>{dueLabel(l, now)}</span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {selected ? (
              <LeadPanel key={selected.id} lead={selected} tenantId={tenantId} onChange={replace} onClose={() => setSelectedId(null)} />
            ) : (
              <p className="hidden lg:block flex-[1_1_340px] max-w-[420px] rounded-[14px] border border-dashed border-line-strong p-6 text-sm text-muted">
                Pick a lead to call, message, change the result or set a reminder.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface LeadPanelProps {
  lead: LeadSummary;
  tenantId: string;
  onChange: (lead: LeadSummary) => void;
  onClose: () => void;
}

const LeadPanel: React.FC<LeadPanelProps> = ({ lead, tenantId, onChange, onClose }) => {
  const [notes, setNotes] = useState<LeadNote[]>([]);
  const [noteText, setNoteText] = useState('');
  const [remind, setRemind] = useState(toInputValue(lead.followUpAt));
  const [askingLost, setAskingLost] = useState(false);
  const [lostReason, setLostReason] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const first = (lead.name || 'there').split(' ')[0];

  useEffect(() => {
    let cancelled = false;
    apiClient
      .listLeadNotes(lead.id, tenantId)
      .then((items) => !cancelled && setNotes(items))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [lead.id, tenantId]);

  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await work();
      setMessage({ kind: 'ok', text: done });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not save. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (status: LeadStatus) => {
    if (status === lead.status) return;
    if (status === 'lost') {
      setAskingLost(true);
      return;
    }
    setAskingLost(false);
    void run(async () => onChange(await apiClient.updateLead(lead.id, { status }, tenantId)), `Marked as ${STATUS_LABEL[status].toLowerCase()}.`);
  };

  const markLost = () =>
    run(async () => {
      onChange(await apiClient.updateLead(lead.id, { status: 'lost', lostReason: lostReason || null }, tenantId));
      setAskingLost(false);
    }, 'Marked as lost.');

  const saveFollowUp = () => {
    const iso = fromInputValue(remind);
    return run(async () => onChange(await apiClient.updateLead(lead.id, { followUpAt: iso }, tenantId)), iso ? 'Follow-up saved. You get a reminder on WhatsApp and email.' : 'Follow-up date cleared.');
  };

  const addNote = () => {
    const text = noteText.trim();
    if (!text) return Promise.resolve();
    return run(async () => {
      const note = await apiClient.addLeadNote(lead.id, text, tenantId);
      setNotes((prev) => [note, ...prev]);
      setNoteText('');
    }, 'Note added.');
  };

  return (
    <section
      aria-labelledby="lead-title"
      className="fixed inset-0 z-40 overflow-y-auto bg-page p-4 lg:static lg:z-auto lg:overflow-visible lg:bg-surface lg:flex-[1_1_340px] lg:max-w-[420px] lg:rounded-[14px] lg:border lg:border-line lg:p-6 flex flex-col gap-5"
      data-testid="lead-panel"
    >
      <button type="button" onClick={onClose} className={`${outlineButton} lg:hidden self-start px-4`}>
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to leads
      </button>

      <div className="flex flex-col gap-1">
        <h2 id="lead-title" className="text-xl font-extrabold text-ink">
          {lead.name}
        </h2>
        <p className="text-sm text-muted">
          {[lead.company, `${leadVia(lead)}, ${formatRelativeTime(lead.createdAt)}`].filter(Boolean).join('. ')}
        </p>
        <p className="text-sm text-ink tabular-nums select-all">{lead.phone}</p>
      </div>

      {lead.note ? <blockquote className="m-0 p-4 rounded-[12px] bg-page text-sm leading-relaxed text-ink border border-line">{lead.note}</blockquote> : null}

      <div className="grid grid-cols-2 gap-2">
        <a href={`tel:${phoneDigits(lead.phone)}`} className={outlineButton}>
          <Phone className="w-4 h-4" aria-hidden="true" />
          Call
        </a>
        <a href={whatsAppUrl(lead.phone, first)} target="_blank" rel="noopener noreferrer" className={outlineButton}>
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          WhatsApp
        </a>
      </div>

      <fieldset className="m-0 p-0 border-0 flex flex-col gap-2">
        <legend className="text-sm font-bold text-ink mb-2">Status</legend>
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => {
            const on = askingLost ? s === 'lost' : lead.status === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() => setStatus(s)}
                className={`min-h-[44px] px-4 rounded-control border text-sm font-bold ${on ? 'bg-ink text-page border-ink' : 'bg-surface text-ink border-line-strong hover:bg-selected'}`}
              >
                {STATUS_LABEL[s]}
              </button>
            );
          })}
        </div>
        {askingLost ? (
          <div className="flex flex-col gap-3 mt-2" data-testid="lost-reason">
            <p id="lost-why" className="text-sm font-bold text-ink">
              Why was it lost? <span className="font-normal text-muted">(optional)</span>
            </p>
            <div role="group" aria-labelledby="lost-why" className="flex flex-wrap gap-1.5">
              {LOST_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={lostReason === r}
                  onClick={() => setLostReason(lostReason === r ? '' : r)}
                  className={`min-h-[44px] px-3.5 rounded-full border text-sm font-bold ${lostReason === r ? 'bg-ink text-page border-ink' : 'bg-surface text-ink border-line-strong hover:bg-selected'}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void markLost()} className="min-h-[44px] px-4 rounded-control bg-action text-on-action text-sm font-bold hover:bg-action-hover disabled:opacity-60">
                Mark as lost
              </button>
              <button type="button" onClick={() => setAskingLost(false)} className={`${outlineButton} px-4`}>
                Cancel
              </button>
            </div>
          </div>
        ) : lead.status === 'lost' && lead.lostReason ? (
          <p className="text-sm text-muted">Reason: {lead.lostReason}</p>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="lead-note" className="text-sm font-bold text-ink">
          Note
        </label>
        <Textarea id="lead-note" rows={3} value={noteText} maxLength={2000} onChange={(e) => setNoteText(e.target.value)} placeholder="What was said, what to send" />
        <button type="button" disabled={busy || !noteText.trim()} onClick={() => void addNote()} className={`${outlineButton} self-start px-4 disabled:opacity-60`}>
          Add note
        </button>
        {notes.length > 0 ? (
          <ul className="list-none m-0 p-0 flex flex-col gap-2" aria-label="Notes">
            {notes.map((n) => (
              <li key={n.id} className="rounded-control bg-page border border-line px-3 py-2 text-sm text-ink">
                <p className="whitespace-pre-wrap">{n.text}</p>
                <time dateTime={n.createdAt} className="text-xs text-muted">
                  {formatRelativeTime(n.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {isOpen(lead) || lead.followUpAt ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="lead-remind" className="text-sm font-bold text-ink">
            Remind me
          </label>
          <input
            id="lead-remind"
            type="datetime-local"
            value={remind}
            onChange={(e) => setRemind(e.target.value)}
            className="min-h-[44px] px-3 rounded-control border border-line-strong bg-surface text-ink text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          />
          <p className="text-sm text-muted">You get the reminder on WhatsApp and email. Times are India time.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void saveFollowUp()} className="flex-1 min-h-[48px] rounded-control bg-action text-on-action text-base font-bold hover:bg-action-hover disabled:opacity-60">
              Save follow-up
            </button>
            {lead.followUpAt ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRemind('');
                  void run(async () => onChange(await apiClient.updateLead(lead.id, { followUpAt: null }, tenantId)), 'Follow-up date cleared.');
                }}
                className={`${outlineButton} px-4`}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div aria-live="polite" className="min-h-[1.25rem]">
        {message ? (
          <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-sm font-semibold ${message.kind === 'error' ? 'text-status-lost-text' : 'text-ink'}`}>
            {message.text}
          </p>
        ) : null}
      </div>
    </section>
  );
};
