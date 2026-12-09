'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, FileText } from 'lucide-react';
import type { ChatMessage, Conversation, InternalNote } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { Avatar } from './ConversationList';
import { canChange, isMine, otherSide, shortTime } from './chat-state';
import { useFeatures } from '../../flags/useFeatures';

export interface OutboxItem {
  clientMessageId: string;
  conversationId: string;
  text?: string;
  replyToMessageId?: string;
  attachmentIds?: string[];
  status: 'sending' | 'failed';
  /** Network failures retry by themselves when the connection is back. */
  offline?: boolean;
  error?: string;
}

export interface StagedAttachment {
  tempId: string;
  id?: string;
  name: string;
  sizeBytes: number;
  kind: 'image' | 'pdf';
  uploading: boolean;
  error?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface SeatOption {
  id: string;
  title: string;
}

const field =
  'w-full rounded-[12px] border border-line-strong bg-surface text-ink text-base px-3 py-2.5 focus:outline-none focus:border-ink focus:ring-1 focus:ring-action';
/** Short answers a company sends again and again. Tapping one puts it in the message box to edit. */
const QUICK_REPLIES = [
  'Thank you for reaching out. We will get back to you today.',
  'Could you share your phone number so we can call you?',
  'Our price list is on our company page. Which products do you need?',
  'We are open Monday to Saturday, 10 am to 6 pm.',
];

const quiet = 'min-h-[44px] px-4 rounded-[12px] border border-line-strong bg-surface text-sm font-bold disabled:opacity-60';
const primary = 'min-h-[44px] px-5 rounded-[12px] bg-action text-on-action text-sm font-extrabold disabled:opacity-60';

function StateLabel({ state }: { state: ChatMessage['state'] }) {
  const text = state === 'read' ? 'Read' : state === 'delivered' ? 'Delivered' : state === 'sent' ? 'Sent' : '';
  return text ? <span className="text-xs text-muted">{text}</span> : null;
}

function Bubble({
  message,
  mine,
  quoted,
  showState,
  onReply,
  onEdit,
  onUnsend,
  changeable,
}: {
  message: ChatMessage;
  mine: boolean;
  quoted?: ChatMessage;
  showState: boolean;
  onReply: () => void;
  onEdit: (text: string) => Promise<void>;
  onUnsend: () => Promise<void>;
  changeable: boolean;
}) {
  const [mode, setMode] = useState<'view' | 'menu' | 'edit' | 'confirm'>('view');
  const [text, setText] = useState(message.text ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const removed = message.state === 'unsent';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setMode('view');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <div className={`group flex items-center gap-1 max-w-[85%] sm:max-w-[70%] ${mine ? 'flex-row-reverse' : ''}`}>
        <div
          className={`rounded-[16px] px-3.5 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap ${
            removed ? 'bg-transparent border border-dashed border-line-strong text-muted italic' : mine ? 'bg-surface text-ink' : 'bg-surface border border-line-strong text-ink'
          }`}
        >
          {quoted && !removed ? (
            <span className={`block mb-1.5 pl-2 border-l-2 text-sm ${mine ? 'border-line text-muted' : 'border-line-strong text-muted'}`}>
              {quoted.state === 'unsent' ? 'Message removed' : (quoted.text ?? '').slice(0, 120)}
            </span>
          ) : null}
          {mode === 'edit' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => onEdit(text));
              }}
              className="flex flex-col gap-2 min-w-[220px]"
            >
              <label className="sr-only" htmlFor={`edit-${message.id}`}>
                Edit message
              </label>
              <textarea id={`edit-${message.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000} className={`${field} text-ink`} autoFocus />
              <span className="flex gap-2 justify-end">
                <button type="button" className={quiet} onClick={() => setMode('view')}>
                  Cancel
                </button>
                <button type="submit" className={primary} disabled={busy || !text.trim()}>
                  Save
                </button>
              </span>
            </form>
          ) : removed ? (
            'Message removed'
          ) : (
            <>
              {message.text ? <span>{message.text}</span> : null}
              {message.attachments && message.attachments.length > 0 ? (
                <div className={`${message.text ? 'mt-2.5' : ''} space-y-2`}>
                  {message.attachments.map((att) => (
                    <div key={att.id} className="attachment-item">
                      {att.kind === 'image' && att.status === 'clean' && att.url ? (
                        <a href={att.url} target="_blank" rel="noopener noreferrer" className="block">
                          <img
                            src={att.url}
                            alt={att.name}
                            className="max-h-60 rounded-[10px] object-cover cursor-pointer block border border-black/10"
                          />
                        </a>
                      ) : att.kind === 'pdf' && att.status === 'clean' && att.url ? (
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={att.name}
                          className={`flex items-center gap-2 rounded-[10px] border p-2.5 text-xs font-semibold hover:underline min-h-[44px] ${
                            mine ? 'border-line bg-selected text-ink' : 'border-line-strong bg-surface text-ink'
                          }`}
                        >
                          <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[200px]">{att.name}</span>
                          <span className="opacity-70 shrink-0 font-normal">({formatBytes(att.sizeBytes)})</span>
                        </a>
                      ) : att.status === 'scanning' ? (
                        <span className="block text-xs italic opacity-75">Scanning {att.name}…</span>
                      ) : att.status === 'blocked' ? (
                        <span className="block text-xs text-error font-medium">Attachment blocked ({att.name})</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
        {!removed && mode !== 'edit' ? (
          <button
            type="button"
            aria-label="Message options"
            aria-expanded={mode === 'menu'}
            onClick={() => setMode(mode === 'menu' ? 'view' : 'menu')}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-muted hover:bg-surface focus-visible:ring-2 focus-visible:ring-action sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
          >
            <span aria-hidden="true">⋯</span>
          </button>
        ) : null}
      </div>
      {mode === 'menu' ? (
        <div className="mt-1 flex gap-1" role="group" aria-label="Message actions">
          <button
            type="button"
            className={quiet}
            onClick={() => {
              setMode('view');
              onReply();
            }}
          >
            Reply
          </button>
          {changeable ? (
            <>
              <button type="button" className={quiet} onClick={() => setMode('edit')}>
                Edit
              </button>
              <button type="button" className={quiet} onClick={() => setMode('confirm')}>
                Unsend
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      {mode === 'confirm' ? (
        <div className="mt-1 rounded-[12px] border border-line-strong bg-surface p-3 text-sm max-w-[320px]" role="alertdialog" aria-label="Unsend message">
          <p>Unsend this message? It is removed for both of you.</p>
          <span className="mt-2 flex gap-2 justify-end">
            <button type="button" className={quiet} onClick={() => setMode('view')}>
              Keep it
            </button>
            <button type="button" className={primary} disabled={busy} onClick={() => void run(onUnsend)}>
              Unsend message
            </button>
          </span>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-1 text-sm text-error">
          {error}
        </p>
      ) : null}
      <span className="mt-0.5 flex gap-2 items-center text-xs text-muted">
        {shortTime(message.createdAt)}
        {message.editedAt && !removed ? <span>Edited</span> : null}
        {mine && showState ? <StateLabel state={message.state} /> : null}
      </span>
    </li>
  );
}

function CompanyTools({
  conv,
  isAdmin,
  seats,
  onStatus,
  onAssign,
  loadNotes,
  addNote,
}: {
  conv: Conversation;
  isAdmin: boolean;
  seats: SeatOption[];
  onStatus: (status: 'open' | 'done') => Promise<void>;
  onAssign: (seatId: string) => Promise<void>;
  loadNotes: () => Promise<InternalNote[]>;
  addNote: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<InternalNote[] | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNotes(null);
    setOpen(false);
  }, [conv.id]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const assignedTitle = seats.find((s) => s.id === conv.assignedSeatId)?.title;

  return (
    <div className="border-b border-line-strong bg-surface px-4 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted">{conv.assignedSeatId ? `Assigned to ${assignedTitle ?? 'a card'}` : 'Not assigned'}</span>
        {isAdmin && seats.length ? (
          <>
            <label htmlFor="assign-seat" className="sr-only">
              Assign to
            </label>
            <select
              id="assign-seat"
              value={conv.assignedSeatId ?? ''}
              disabled={busy}
              onChange={(e) => e.target.value && void run(() => onAssign(e.target.value))}
              className="min-h-[40px] rounded-[10px] border border-line-strong bg-surface px-2 text-sm"
            >
              <option value="">Assign to…</option>
              {seats.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </>
        ) : null}
        <span className="ml-auto flex gap-2">
          <button type="button" className={quiet} aria-expanded={open} onClick={() => {
            setOpen(!open);
            if (!notes) void run(async () => setNotes(await loadNotes()));
          }}>
            Notes{notes?.length ? ` (${notes.length})` : ''}
          </button>
          <button type="button" className={quiet} disabled={busy} onClick={() => void run(() => onStatus(conv.status === 'done' ? 'open' : 'done'))}>
            {conv.status === 'done' ? 'Reopen' : 'Mark done'}
          </button>
        </span>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-error">
          {error}
        </p>
      ) : null}
      {open ? (
        <div className="mt-3 rounded-[12px] bg-page p-3">
          <p className="text-xs font-semibold text-muted">Internal notes. Only your team sees these.</p>
          <ul className="mt-2 space-y-2">
            {(notes ?? []).map((n) => (
              <li key={n.id} className="rounded-[10px] bg-surface border border-line-strong px-3 py-2">
                <span className="whitespace-pre-wrap">{n.text}</span>
                <span className="block text-xs text-muted mt-1">{shortTime(n.createdAt)}</span>
              </li>
            ))}
            {notes && !notes.length ? <li className="text-muted">No notes yet.</li> : null}
          </ul>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const text = note.trim();
              if (!text) return;
              void run(async () => {
                await addNote(text);
                setNote('');
                setNotes(await loadNotes());
              });
            }}
          >
            <label htmlFor="note-text" className="sr-only">
              Add a note
            </label>
            <input id="note-text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Add a note for your team" className={field} />
            <button type="submit" className={primary} disabled={busy || !note.trim()}>
              Add note
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export interface ThreadProps {
  conv: Conversation;
  messages: ChatMessage[];
  hasOlder: boolean;
  loading: boolean;
  outbox: OutboxItem[];
  typing: boolean;
  companyInbox: boolean;
  isAdmin: boolean;
  seats: SeatOption[];
  onBack: () => void;
  onLoadOlder: () => void;
  onSend: (text?: string, replyToMessageId?: string, attachmentIds?: string[]) => void;
  onRetry: (item: OutboxItem) => void;
  onDiscard: (item: OutboxItem) => void;
  onTyping: () => void;
  onEdit: (messageId: string, text: string) => Promise<void>;
  onUnsend: (messageId: string) => Promise<void>;
  onAccept: () => Promise<void>;
  onIgnore: () => Promise<void>;
  onStatus: (status: 'open' | 'done') => Promise<void>;
  onAssign: (seatId: string) => Promise<void>;
  loadNotes: () => Promise<InternalNote[]>;
  addNote: (text: string) => Promise<void>;
}

export function Thread(props: ThreadProps) {
  const features = useFeatures();
  const { conv, messages, outbox } = props;
  const other = otherSide(conv);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [stagedAttachments, setStagedAttachments] = useState<StagedAttachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [answering, setAnswering] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length, outbox.length, conv.id]);

  const byId = new Map(messages.map((m) => [m.id, m]));
  const lastMine = [...messages].reverse().find((m) => isMine(m, conv.viewer) && m.state !== 'unsent');
  const incoming = conv.requestDirection === 'incoming' && conv.requestState === 'pending';
  const waiting = conv.requestDirection === 'outgoing' && !conv.canSend;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setAttachError(null);

    const currentCount = stagedAttachments.length;
    if (currentCount + files.length > 10) {
      setAttachError('Maximum 10 attachments per message.');
      e.target.value = '';
      return;
    }

    const MAX_SIZE = 25 * 1024 * 1024; // 25 MB
    const newItems: StagedAttachment[] = [];

    for (const f of files) {
      if (f.size > MAX_SIZE) {
        setAttachError(`${f.name} exceeds the 25 MB limit.`);
        continue;
      }
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const kind: 'image' | 'pdf' = f.type === 'application/pdf' ? 'pdf' : 'image';
      newItems.push({
        tempId,
        name: f.name,
        sizeBytes: f.size,
        kind,
        uploading: true,
      });

      apiClient
        .uploadMedia(f, 'chat_attachment')
        .then((media) => {
          setStagedAttachments((prev) =>
            prev.map((item) => (item.tempId === tempId ? { ...item, id: media.id, uploading: false } : item))
          );
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : 'Upload failed';
          setStagedAttachments((prev) =>
            prev.map((item) => (item.tempId === tempId ? { ...item, uploading: false, error: msg } : item))
          );
        });
    }

    setStagedAttachments((prev) => [...prev, ...newItems]);
    e.target.value = '';
  };

  const removeStagedAttachment = (tempId: string) => {
    setStagedAttachments((prev) => prev.filter((a) => a.tempId !== tempId));
  };

  const submit = () => {
    const text = draft.trim();
    const readyAttachments = stagedAttachments.filter((a) => a.id && !a.uploading && !a.error);
    const anyUploading = stagedAttachments.some((a) => a.uploading);
    if (anyUploading) return;
    if (!text && readyAttachments.length === 0) return;

    props.onSend(
      text || undefined,
      replyTo?.id,
      readyAttachments.length > 0 ? readyAttachments.map((a) => a.id!) : undefined
    );
    setDraft('');
    setReplyTo(null);
    setStagedAttachments([]);
    setAttachError(null);
  };

  const answer = async (fn: () => Promise<void>) => {
    setAnswering(true);
    setAnswerError(null);
    try {
      await fn();
    } catch (err) {
      setAnswerError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setAnswering(false);
    }
  };

  return (
    <section className="flex flex-col h-full min-h-0" aria-label={`Conversation with ${other.name}`}>
      <header className="flex items-center gap-3 px-4 h-16 border-b border-line-strong bg-surface shrink-0">
        <button type="button" onClick={props.onBack} className="md:hidden min-h-[44px] px-2 -ml-2 font-bold text-sm" aria-label="Back to conversations">
          ←
        </button>
        <Avatar name={other.name} photoUrl={other.photoUrl} size={40} online={conv.otherOnline} />
        <div className="min-w-0">
          <h2 className="font-bold truncate">
            {other.handle && features?.has('network_profiles_directory') ? (
              <a href={other.type === 'company' ? `/network/company/${other.handle}` : `/network/in/${other.handle}`} className="hover:underline underline-offset-2">
                {other.name}
              </a>
            ) : (
              other.name
            )}
          </h2>
          <p className="text-xs text-muted truncate">
            {props.typing ? 'Typing…' : conv.otherOnline ? 'Online' : other.headline ?? (other.type === 'company' ? 'Company' : 'Member')}
          </p>
        </div>
      </header>

      {props.companyInbox && conv.status ? (
        <CompanyTools conv={conv} isAdmin={props.isAdmin} seats={props.seats} onStatus={props.onStatus} onAssign={props.onAssign} loadNotes={props.loadNotes} addNote={props.addNote} />
      ) : null}

      {incoming ? (
        <div className="border-b border-line-strong bg-surface px-4 py-3 text-sm" role="region" aria-label="Message request">
          <p>
            <strong>{other.name}</strong> wants to message you. They cannot send more until you accept. They are not told if you ignore it.
          </p>
          {answerError ? (
            <p role="alert" className="mt-1 text-error">
              {answerError}
            </p>
          ) : null}
          <span className="mt-2 flex gap-2">
            <button type="button" className={primary} disabled={answering} onClick={() => void answer(props.onAccept)}>
              Accept
            </button>
            <button type="button" className={quiet} disabled={answering} onClick={() => void answer(props.onIgnore)}>
              Ignore
            </button>
          </span>
        </div>
      ) : null}

      <div className="flex-1 min-h-0 overflow-y-auto bg-page px-4 py-4">
        {props.hasOlder ? (
          <div className="text-center mb-3">
            <button type="button" className={quiet} onClick={props.onLoadOlder} disabled={props.loading}>
              Show earlier messages
            </button>
          </div>
        ) : null}
        {props.loading && !messages.length ? <p className="text-sm text-muted" aria-busy="true">Loading messages…</p> : null}
        <ul className="space-y-3">
          {messages.map((m) => (
            <Bubble
              key={m.id}
              message={m}
              mine={isMine(m, conv.viewer)}
              quoted={m.replyToMessageId ? byId.get(m.replyToMessageId) : undefined}
              showState={m.id === lastMine?.id}
              changeable={canChange(m, conv.viewer)}
              onReply={() => {
                setReplyTo(m);
                composerRef.current?.focus();
              }}
              onEdit={(text) => props.onEdit(m.id, text)}
              onUnsend={() => props.onUnsend(m.id)}
            />
          ))}
          {outbox.map((item) => (
            <li key={item.clientMessageId} className="flex flex-col items-end">
              <div className="max-w-[85%] sm:max-w-[70%] rounded-[16px] px-3.5 py-2.5 text-[15px] whitespace-pre-wrap break-words bg-selected text-ink">
                {item.text}
                {item.attachmentIds && item.attachmentIds.length > 0 ? (
                  <span className="block mt-1 text-xs opacity-75">
                    <Paperclip className="inline w-3.5 h-3.5 mr-1" aria-hidden="true" />{item.attachmentIds.length} {item.attachmentIds.length === 1 ? 'attachment' : 'attachments'}
                  </span>
                ) : null}
              </div>
              {item.status === 'sending' ? (
                <span className="mt-0.5 text-xs text-muted">Sending…</span>
              ) : (
                <span className="mt-0.5 flex flex-wrap gap-2 items-center justify-end text-xs" role="status">
                  <span className="text-error font-semibold">{item.offline ? 'Not sent yet. It will send when you are back online.' : item.error ?? 'Not sent.'}</span>
                  <button type="button" className="underline font-bold min-h-[32px]" onClick={() => props.onRetry(item)}>
                    Retry
                  </button>
                  <button type="button" className="underline min-h-[32px]" onClick={() => props.onDiscard(item)}>
                    Discard
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
        <div ref={endRef} />
      </div>

      <footer className="border-t border-line-strong bg-surface px-4 py-3 shrink-0">
        {waiting ? (
          <p className="text-sm text-muted" role="status">
            Request sent. You can send more messages after {other.name} accepts.
          </p>
        ) : incoming ? (
          <p className="text-sm text-muted">Accept the request to reply, or reply below to accept it.</p>
        ) : null}
        {!waiting ? (
          <form
            className="mt-1 flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {replyTo ? (
              <div className="flex items-center gap-2 rounded-[10px] bg-page px-3 py-2 text-sm">
                <span className="truncate">
                  Replying to: <span className="text-muted">{(replyTo.text ?? '').slice(0, 80)}</span>
                </span>
                <button type="button" className="ml-auto underline min-h-[32px]" onClick={() => setReplyTo(null)}>
                  Cancel reply
                </button>
              </div>
            ) : null}
            {stagedAttachments.length > 0 ? (
              <div className="flex flex-wrap gap-2 py-1" aria-label="Attachments to send">
                {stagedAttachments.map((att) => (
                  <div
                    key={att.tempId}
                    className="flex items-center gap-1.5 rounded-[10px] border border-line-strong bg-page px-2.5 py-1 text-xs"
                  >
                    <span className="truncate max-w-[140px]">{att.name}</span>
                    <span className="text-muted">({formatBytes(att.sizeBytes)})</span>
                    {att.uploading ? (
                      <span className="text-ink font-bold text-[11px]" aria-live="polite">Uploading…</span>
                    ) : att.error ? (
                      <span className="text-error font-bold text-[11px]">{att.error}</span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeStagedAttachment(att.tempId)}
                      aria-label={`Remove ${att.name}`}
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center font-bold text-muted hover:text-ink"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            {attachError ? (
              <p role="alert" className="text-xs text-error">
                {attachError}
              </p>
            ) : null}
            {props.companyInbox ? (
              <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Quick replies">
                {QUICK_REPLIES.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => {
                      setDraft((d) => (d.trim() ? `${d.trimEnd()} ${reply}` : reply));
                      composerRef.current?.focus();
                    }}
                    className="shrink-0 min-h-[36px] max-w-[260px] truncate px-3 rounded-full border border-line-strong bg-surface text-xs font-semibold hover:bg-selected"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="flex gap-2 items-end">
              <label htmlFor="chat-file-input" className="sr-only">
                Upload attachments
              </label>
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                id="chat-file-input"
                aria-label="Upload attachments"
                onChange={handleFileSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-w-[44px] min-h-[44px] rounded-[12px] border border-line-strong bg-surface flex items-center justify-center text-ink hover:bg-page disabled:opacity-50"
                aria-label="Add attachment"
                title="Add attachment (images or PDF, max 25 MB)"
                disabled={stagedAttachments.length >= 10}
              >
                <Paperclip className="w-5 h-5" aria-hidden="true" />
              </button>
              <label htmlFor="composer" className="sr-only">
                Message {other.name}
              </label>
              <textarea
                id="composer"
                ref={composerRef}
                value={draft}
                rows={1}
                maxLength={4000}
                placeholder={`Message ${other.name}`}
                onChange={(e) => {
                  setDraft(e.target.value);
                  props.onTyping();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                className={`${field} resize-none max-h-40`}
              />
              <button
                type="submit"
                className={primary}
                disabled={(!draft.trim() && stagedAttachments.filter((a) => !a.uploading && !a.error).length === 0) || stagedAttachments.some((a) => a.uploading)}
              >
                Send
              </button>
            </div>
            {draft.length > 3800 ? <p className="text-xs text-muted">{4000 - draft.length} characters left</p> : null}
          </form>
        ) : null}
      </footer>
    </section>
  );
}
