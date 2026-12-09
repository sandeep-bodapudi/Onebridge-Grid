'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Copy,
  Check,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  Clock,
  Smartphone,
  X,
} from 'lucide-react';
import { Button, cn } from '@onebridge/ui-kit';
import type { LeadSummary } from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { generateOfflineQrSvg } from './qr-offline-generator';
import { OfflineSyncQueue } from './offline-sync-queue';
import { usePwaInstall } from './usePwaInstall';
import { executeSecurityWipe, recordLastOnline, checkStaleHeartbeat } from './security-wipe';

export interface MyCardProps {
  cardId: string;
  name: string;
  designation?: string;
  companyName: string;
  businessId?: string;
  phone?: string;
  email?: string;
  shortUrl: string;
  vcardUrl?: string;
  /** The company this card belongs to; used to fetch the newest lead from the server while online. */
  tenantId?: string;
  onSignOut?: () => void;
}

export const MyCardScreen: React.FC<MyCardProps> = ({
  cardId,
  name,
  designation,
  companyName,
  businessId,
  phone: _phone,
  email: _email,
  shortUrl,
  vcardUrl,
  tenantId,
  onSignOut,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [visits, setVisits] = useState(0);
  const [installDismissed, setInstallDismissed] = useState(true);

  // Offline queue state
  const [queue] = useState(() => new OfflineSyncQueue());
  const [pendingCount, setPendingCount] = useState(0);
  const [recentLeads, setRecentLeads] = useState<
    Awaited<ReturnType<OfflineSyncQueue['getRecentLeads']>>
  >([]);
  const [isSyncing, setIsSyncing] = useState(false);
  // The newest lead on this person's own cards, from the server (only while online).
  const [serverNewest, setServerNewest] = useState<LeadSummary | null>(null);
  const [markError, setMarkError] = useState<string | null>(null);

  // Quick Lead Capture Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [leadConsent, setLeadConsent] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSuccess, setLeadSuccess] = useState(false);

  // PWA Install Hook
  const { isInstallable, isIosSafari, promptInstall, dismissBanner } = usePwaInstall();

  // The home-screen prompt appears from the second visit on, and never again once dismissed.
  useEffect(() => {
    try {
      const n = Number(localStorage.getItem('onebridge_mycard_visits') ?? '0') + 1;
      localStorage.setItem('onebridge_mycard_visits', String(n));
      setVisits(n);
      setInstallDismissed(localStorage.getItem('onebridge_mycard_install_dismissed') === '1');
    } catch {
      // Storage not available: no prompt.
    }
  }, []);
  const showInstall = visits >= 2 && !installDismissed && (isInstallable || isIosSafari);
  const closeInstall = () => {
    try {
      localStorage.setItem('onebridge_mycard_install_dismissed', '1');
    } catch {
      // ignore
    }
    setInstallDismissed(true);
    dismissBanner();
  };
  const localNewest = recentLeads[0];
  // A lead that is already on the server is shown from there, so Mark contacted works on the real record.
  // A lead still waiting on this phone is shown first, until it is sent.
  const newest =
    serverNewest && (!localNewest || localNewest.status === 'synced')
      ? {
          status: 'synced' as const,
          leadData: { name: serverNewest.name, phone: serverNewest.phone, company: serverNewest.company, note: serverNewest.note },
        }
      : localNewest;
  const newestPhone = newest?.leadData?.phone?.replace(/[^\d+]/g, '');
  const newestWa = newestPhone?.replace(/^\+/, '');
  const newestFirst = (newest?.leadData?.name || 'visitor').split(' ')[0];

  const loadServerNewest = useCallback(async () => {
    if (!tenantId || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    try {
      const page = await apiClient.listLeadsPage({ owner: 'me', limit: 1 }, tenantId);
      setServerNewest(page.items[0] ?? null);
    } catch {
      // Offline or signed out: the leads saved on this phone are still shown.
    }
  }, [tenantId]);

  useEffect(() => {
    void loadServerNewest();
  }, [loadServerNewest]);

  const markContacted = async () => {
    if (!serverNewest || !tenantId) return;
    setMarkError(null);
    try {
      setServerNewest(await apiClient.updateLead(serverNewest.id, { status: 'contacted' }, tenantId));
    } catch {
      setMarkError('Could not save. Check your connection and try again.');
    }
  };

  // Load offline queue status and generate QR
  const refreshQueueStatus = useCallback(async () => {
    try {
      const [count, recent] = await Promise.all([
        queue.getPendingQueueCount(),
        queue.getRecentLeads(5),
      ]);
      setPendingCount(count);
      setRecentLeads(recent);
    } catch {
      // Storage access resilience
    }
  }, [queue]);

  useEffect(() => {
    // Generate QR code client-side
    generateOfflineQrSvg(shortUrl, {
      width: 240,
    })
      .then(setQrSvg)
      .catch(() => undefined);

    // Online/offline listeners
    const handleOnline = () => {
      setIsOnline(true);
      recordLastOnline();
      // Auto-flush pending leads when returning online
      queue.flushQueue().finally(refreshQueueStatus);
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial load
    recordLastOnline();
    refreshQueueStatus();

    // Check 14-day statutory retention limit
    const lastOnline = localStorage.getItem('onebridge_mycard_last_online');
    if (checkStaleHeartbeat(lastOnline, 14)) {
      executeSecurityWipe().then(() => {
        if (onSignOut) onSignOut();
      });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [shortUrl, queue, refreshQueueStatus, onSignOut]);

  // Copy shortlink
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Download QR as SVG file
  const handleDownloadQr = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/\s+/g, '-').toLowerCase()}-qr.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Share via WhatsApp
  const handleWhatsAppShare = () => {
    const text = `Hi, here is my digital card from ${companyName}:\n${shortUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  // Manual queue sync
  const handleManualSync = async () => {
    if (!isOnline || isSyncing) return;
    setIsSyncing(true);
    try {
      await queue.flushQueue(undefined, true);
      await refreshQueueStatus();
    } finally {
      setIsSyncing(false);
    }
  };

  // Submit offline lead form
  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError(null);

    if (!leadName.trim()) {
      setLeadError('Enter the visitor’s name.');
      return;
    }
    if (!leadPhone.trim()) {
      setLeadError('Enter the visitor’s phone number.');
      return;
    }
    if (!leadConsent) {
      setLeadError('Ask the visitor to agree before you save their details.');
      return;
    }

    try {
      await queue.addOfflineLead({
        cardId,
        name: leadName.trim(),
        phone: leadPhone.trim(),
        email: leadEmail.trim() || undefined,
        company: leadCompany.trim() || undefined,
        note: leadNote.trim() || undefined,
      });

      if (isOnline) {
        queue.flushQueue().catch(() => {});
      }

      setLeadSuccess(true);
      setTimeout(() => {
        setLeadSuccess(false);
        setIsModalOpen(false);
        setLeadName('');
        setLeadPhone('');
        setLeadEmail('');
        setLeadCompany('');
        setLeadNote('');
        setLeadConsent(false);
      }, 1000);

      await refreshQueueStatus();
    } catch (err) {
      setLeadError(err instanceof Error ? err.message : 'Could not save this lead. Try again.');
    }
  };

  const tab = 'min-h-[52px] flex flex-col items-center justify-center gap-1 text-xs font-semibold text-muted';
  return (
    <div className="max-w-[420px] mx-auto min-h-screen bg-page text-ink flex flex-col pb-24" data-testid="my-card-screen">
      <header className="px-5 pt-5 pb-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted truncate">{companyName}</p>
          <h1 className="text-2xl font-extrabold tracking-tight">My card</h1>
        </div>
        <span
          className={cn('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold', isOnline ? 'bg-status-won-bg text-status-won-text' : 'bg-selected text-ink')}
          role="status"
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5" aria-hidden="true" /> : <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </header>

      <div className="px-4 flex flex-col gap-3.5">
        {showInstall && (
          <div className="p-3 rounded-xl bg-surface border border-line flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Smartphone className="w-5 h-5 shrink-0" aria-hidden="true" />
              <p className="text-sm">
                <span className="font-semibold block">Keep this card on your phone</span>
                {isIosSafari ? 'Tap Share, then Add to Home Screen.' : 'Add it to your home screen to open it fast.'}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isInstallable && (
                <button type="button" onClick={promptInstall} className="min-h-[44px] px-3 rounded-lg bg-action text-on-action text-sm font-bold hover:bg-action-hover">
                  Add
                </button>
              )}
              <button type="button" onClick={closeInstall} className="min-h-[44px] min-w-[44px] flex items-center justify-center text-muted hover:text-ink" aria-label="Not now">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <section aria-label="Newest lead" className="rounded-2xl bg-surface border border-line p-4 flex flex-col gap-2">
          {newest ? (
            <>
              <span className="inline-flex self-start items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-selected text-ink text-xs font-bold">
                {newest.status === 'synced' ? 'Newest lead' : 'Newest lead, saved on this phone'}
              </span>
              <p className="text-base font-bold">
                {newest.leadData?.name || 'Visitor'}
                {newest.leadData?.company ? `, ${newest.leadData.company}` : ''}
              </p>
              {newest.leadData?.note && <p className="text-sm text-muted">{newest.leadData.note}</p>}
              <div className="grid grid-cols-2 gap-2 mt-1">
                <a href={`tel:${newestPhone}`} className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg bg-action text-on-action font-bold text-sm hover:bg-action-hover">
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  Call {newestFirst}
                </a>
                <a href={`https://wa.me/${newestWa}`} target="_blank" rel="noopener noreferrer" className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg border border-line-strong font-semibold text-sm hover:bg-selected">
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  WhatsApp
                </a>
              </div>
              {serverNewest && newest.status === 'synced' ? (
                serverNewest.status === 'new' ? (
                  <button type="button" onClick={() => void markContacted()} className="min-h-[44px] flex items-center justify-center rounded-lg border border-line-strong text-sm font-semibold hover:bg-selected">
                    Mark contacted
                  </button>
                ) : (
                  <p className="text-sm text-muted">Marked as {serverNewest.status}.</p>
                )
              ) : null}
              {markError ? (
                <p role="alert" className="text-sm font-semibold text-status-lost-text">
                  {markError}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted">No leads yet. When someone shares their details with you, they appear here.</p>
          )}
          <button type="button" onClick={() => setIsModalOpen(true)} className="min-h-[44px] mt-1 flex items-center justify-center gap-2 rounded-lg border border-line-strong text-sm font-semibold hover:bg-selected">
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add a lead
          </button>
          {pendingCount > 0 && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="flex items-center gap-1.5 text-sm text-muted">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                {pendingCount} {pendingCount > 1 ? 'leads' : 'lead'} waiting to send
              </span>
              <button type="button" disabled={!isOnline || isSyncing} onClick={handleManualSync} className="min-h-[44px] px-3 rounded-lg text-sm font-semibold border border-line-strong disabled:opacity-50 flex items-center">
                <RefreshCw className={cn('w-3.5 h-3.5 mr-1', isSyncing && 'animate-spin')} aria-hidden="true" />
                Send now
              </button>
            </div>
          )}
        </section>

        <section aria-label="Your QR code" className="rounded-2xl bg-surface border border-line p-5 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-muted">Show this to a customer. It works without internet.</p>
          <div className="p-3 rounded-xl bg-surface border border-line flex items-center justify-center min-h-[220px]">
            {qrSvg ? (
              <div
                dangerouslySetInnerHTML={{ __html: qrSvg }}
                className="w-[200px] h-[200px] flex items-center justify-center"
                role="img"
                aria-label={`QR code for ${name}'s card`}
              />
            ) : (
              <div className="w-[200px] h-[200px] flex items-center justify-center text-sm text-muted">Getting your QR…</div>
            )}
          </div>
          <p className="text-base font-bold">{name}</p>
          {designation && <p className="text-sm text-muted -mt-2">{designation}</p>}
          <p className="text-sm font-semibold break-all">{shortUrl.replace(/^https?:\/\//, '')}</p>
          <div className="grid grid-cols-2 gap-2 w-full">
            <button type="button" onClick={handleWhatsAppShare} className="min-h-[44px] rounded-lg border border-line-strong text-sm font-bold hover:bg-selected flex items-center justify-center gap-1.5">
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              Share on WhatsApp
            </button>
            <button type="button" onClick={handleCopyLink} className="min-h-[44px] rounded-lg border border-line-strong text-sm font-bold hover:bg-selected flex items-center justify-center gap-1.5">
              {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={handleDownloadQr} className="min-h-[44px] px-2 text-sm font-semibold underline">
              Download QR
            </button>
            <a href={vcardUrl || `/c/${cardId}.vcf`} download className="min-h-[44px] px-2 inline-flex items-center text-sm font-semibold underline">
              Save contact
            </a>
          </div>
        </section>

        <p className="text-xs text-muted text-center px-2">
          This card belongs to {companyName}{businessId ? ` (${businessId})` : ''}. Leads saved on this phone are locked, and removed after 14 days offline.
        </p>
        {onSignOut && (
          <button
            type="button"
            onClick={async () => {
              await executeSecurityWipe();
              onSignOut();
            }}
            className="min-h-[44px] px-4 text-sm font-semibold text-status-lost-text underline self-center"
          >
            Sign out and clear this phone
          </button>
        )}
      </div>

      <nav aria-label="Main" className="fixed bottom-0 inset-x-0 mx-auto max-w-[420px] grid grid-cols-4 bg-surface border-t border-line px-1.5 pb-3 pt-1.5">
        <a href="/my-card" aria-current="page" className={cn(tab, 'text-ink font-extrabold')}>
          <span className="w-[22px] h-[3px] rounded bg-action" aria-hidden="true" />
          My card
        </a>
        <a href="/leads" className={tab}>
          <span className="w-[22px] h-[3px]" aria-hidden="true" />
          My leads
        </a>
        <a href="/messages" className={tab}>
          <span className="w-[22px] h-[3px]" aria-hidden="true" />
          Messages
        </a>
        <a href="/profile" className={tab}>
          <span className="w-[22px] h-[3px]" aria-hidden="true" />
          Profile
        </a>
      </nav>

      {isModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="capture-lead-title" className="fixed inset-0 z-50 bg-ink/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl bg-surface border border-line p-5 text-ink shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-line">
              <h2 id="capture-lead-title" className="text-base font-bold">Add a lead</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="min-h-[44px] min-w-[44px] flex items-center justify-center text-muted hover:text-ink" aria-label="Close">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {leadError && (
              <div role="alert" className="mb-3 p-2.5 rounded-lg bg-status-lost-bg text-status-lost-text text-sm">
                {leadError}
              </div>
            )}

            {leadSuccess ? (
              <div className="py-6 text-center space-y-2" role="status">
                <div className="w-12 h-12 rounded-full bg-status-won-bg text-status-won-text flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="text-base font-bold">Lead saved</p>
                <p className="text-sm text-muted">{isOnline ? 'Sent to your company.' : 'Saved on this phone. It will send when you are back online.'}</p>
              </div>
            ) : (
              <form onSubmit={handleAddLead} className="space-y-3">
                <div>
                  <label htmlFor="lead-name" className="block text-sm font-semibold text-ink mb-1">Visitor name</label>
                  <input id="lead-name" type="text" required value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Priya Sharma" className="w-full min-h-[44px] px-3 rounded-lg bg-page border border-line-strong text-sm text-ink placeholder:text-muted focus:outline-none focus:border-action" />
                </div>
                <div>
                  <label htmlFor="lead-phone" className="block text-sm font-semibold text-ink mb-1">Phone number</label>
                  <input id="lead-phone" type="tel" required value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} placeholder="+91 98765 43210" className="w-full min-h-[44px] px-3 rounded-lg bg-page border border-line-strong text-sm text-ink placeholder:text-muted focus:outline-none focus:border-action" />
                </div>
                <div>
                  <label htmlFor="lead-email" className="block text-sm font-semibold text-ink mb-1">Email (optional)</label>
                  <input id="lead-email" type="email" value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} placeholder="priya@example.in" className="w-full min-h-[44px] px-3 rounded-lg bg-page border border-line-strong text-sm text-ink placeholder:text-muted focus:outline-none focus:border-action" />
                </div>
                <div>
                  <label htmlFor="lead-company" className="block text-sm font-semibold text-ink mb-1">Company (optional)</label>
                  <input id="lead-company" type="text" value={leadCompany} onChange={(e) => setLeadCompany(e.target.value)} placeholder="Sharma Enterprises" className="w-full min-h-[44px] px-3 rounded-lg bg-page border border-line-strong text-sm text-ink placeholder:text-muted focus:outline-none focus:border-action" />
                </div>
                <div>
                  <label htmlFor="lead-note" className="block text-sm font-semibold text-ink mb-1">Note (optional)</label>
                  <input id="lead-note" type="text" value={leadNote} onChange={(e) => setLeadNote(e.target.value)} placeholder="Needs a quote this week" className="w-full min-h-[44px] px-3 rounded-lg bg-page border border-line-strong text-sm text-ink placeholder:text-muted focus:outline-none focus:border-action" />
                </div>
                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input type="checkbox" required checked={leadConsent} onChange={(e) => setLeadConsent(e.target.checked)} className="mt-1 w-4 h-4" />
                  <span className="text-sm text-muted">The visitor agreed to share their contact details with {companyName}.</span>
                </label>
                <div className="pt-2 flex items-center gap-2">
                  <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 min-h-[44px] text-sm font-semibold">
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1 min-h-[44px] bg-action text-on-action font-bold text-sm hover:bg-action-hover">
                    Save lead
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
