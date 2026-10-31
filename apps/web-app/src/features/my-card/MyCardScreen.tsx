'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Download,
  Share2,
  Copy,
  Check,
  Radio,
  MessageCircle,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  Clock,
  Shield,
  Smartphone,
  X,
  ExternalLink,
} from 'lucide-react';
import { Button, SpanMark, cn } from '@onebridge/ui-kit';
import { generateOfflineQrSvg } from './qr-offline-generator';
import { OfflineSyncQueue, AddOfflineLeadInput, MAX_OFFLINE_LEADS } from './offline-sync-queue';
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
  brandColor?: string;
  vcardUrl?: string;
  onSignOut?: () => void;
}

export const MyCardScreen: React.FC<MyCardProps> = ({
  cardId,
  name,
  designation,
  companyName,
  businessId,
  phone,
  email,
  shortUrl,
  brandColor = '#1B2A4A',
  vcardUrl,
  onSignOut,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showNfcHint, setShowNfcHint] = useState(false);

  // Offline queue state
  const [queue] = useState(() => new OfflineSyncQueue());
  const [pendingCount, setPendingCount] = useState(0);
  const [recentLeads, setRecentLeads] = useState<
    Awaited<ReturnType<OfflineSyncQueue['getRecentLeads']>>
  >([]);
  const [isSyncing, setIsSyncing] = useState(false);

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
  const { isInstallable, isIosSafari, promptInstall, dismissBanner, showBanner } = usePwaInstall();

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
      darkColor: brandColor,
      lightColor: '#FFFFFF',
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
  }, [shortUrl, brandColor, queue, refreshQueueStatus, onSignOut]);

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
    const text = `Hi, here is my digital business card from ${companyName}:\n${shortUrl}`;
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
      setLeadError('Please enter visitor name.');
      return;
    }
    if (!leadPhone.trim()) {
      setLeadError('Please enter visitor phone number.');
      return;
    }
    if (!leadConsent) {
      setLeadError('Visitor consent is required under DPDP regulations.');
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
      setLeadError(err instanceof Error ? err.message : 'Could not save lead');
    }
  };

  return (
    <div
      className="max-w-[420px] mx-auto min-h-screen bg-charcoal text-warm-paper flex flex-col p-4 pb-20 select-none"
      data-testid="my-card-screen"
    >
      {/* Top Bar: Network & Security */}
      <header className="flex items-center justify-between mb-4 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <SpanMark className="w-5 h-5" />
          <span className="text-xs font-bold tracking-tight">OneBridge My Card</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold',
              isOnline ? 'bg-success/20 text-[#8FD7AE]' : 'bg-brand-orange/20 text-brand-orange'
            )}
            title={isOnline ? 'Connected to OneBridge Cloud' : 'Offline storage active'}
          >
            {isOnline ? (
              <>
                <Wifi className="w-3 h-3" aria-hidden="true" />
                Online
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3" aria-hidden="true" />
                Offline
              </>
            )}
          </span>
        </div>
      </header>

      {/* PWA In-Context Install Prompt */}
      {showBanner && isInstallable && (
        <div className="mb-4 p-3 rounded-[12px] bg-white/5 border border-white/15 flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-brand-orange shrink-0" aria-hidden="true" />
            <div className="text-xs">
              <span className="font-bold block">Add to Home Screen</span>
              <span className="text-warm-paper/70">Instant offline card sharing</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={promptInstall}
              className="min-h-[44px] px-3.5 py-1.5 rounded-control bg-brand-orange text-charcoal text-xs font-bold hover:brightness-105"
            >
              Install
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-warm-paper/50 hover:text-warm-paper"
              aria-label="Dismiss banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* iOS Safari Installation Guide */}
      {isIosSafari && (
        <div className="mb-4 p-3 rounded-[12px] bg-white/5 border border-white/10 text-xs text-warm-paper/80">
          <p className="font-semibold text-warm-paper mb-1 flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-brand-orange" aria-hidden="true" />
            Install on your iPhone:
          </p>
          <p className="text-[11px] text-warm-paper/70">
            Tap the <span className="font-bold text-warm-paper">Share</span> button in Safari and select{' '}
            <span className="font-bold text-warm-paper">Add to Home Screen</span>.
          </p>
        </div>
      )}

      {/* Hero Card Container */}
      <div className="rounded-[18px] bg-white text-charcoal p-6 shadow-xl border border-sand-border flex flex-col items-center text-center mb-5">
        {businessId && (
          <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-charcoal/60 bg-sand/30 px-2 py-0.5 rounded mb-2">
            ID: {businessId}
          </span>
        )}
        <h1 className="text-xl font-bold tracking-tight text-charcoal">{name}</h1>
        {designation && <p className="text-xs font-medium text-charcoal/70 mt-0.5">{designation}</p>}
        <p className="text-xs font-semibold text-brand-orange mt-1">{companyName}</p>

        {/* QR Code Canvas */}
        <div className="my-5 p-3 rounded-[14px] bg-white border border-sand-border shadow-sm flex items-center justify-center min-h-[220px]">
          {qrSvg ? (
            <div
              dangerouslySetInnerHTML={{ __html: qrSvg }}
              className="w-[200px] h-[200px] flex items-center justify-center"
              aria-label={`QR code for ${name}'s digital card`}
            />
          ) : (
            <div className="w-[200px] h-[200px] flex items-center justify-center text-xs text-charcoal/40 animate-pulse">
              Generating offline QR...
            </div>
          )}
        </div>

        {/* Hero Actions */}
        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={handleDownloadQr}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-control border border-charcoal/20 text-charcoal text-xs font-semibold hover:bg-sand/20 flex items-center justify-center"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
            Download QR
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-control border border-charcoal/20 text-charcoal text-xs font-semibold hover:bg-sand/20 flex items-center justify-center"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 mr-1.5 text-success" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                Copy Link
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick Share Action Row */}
      <div className="grid grid-cols-3 gap-2 mb-5">
        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="min-h-[44px] p-3 rounded-[12px] bg-white/5 border border-white/10 hover:border-white/25 flex flex-col items-center justify-center text-center transition-colors"
        >
          <MessageCircle className="w-5 h-5 text-[#8FD7AE] mb-1" aria-hidden="true" />
          <span className="text-[11px] font-semibold text-warm-paper">WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => setShowNfcHint((v) => !v)}
          className="min-h-[44px] p-3 rounded-[12px] bg-white/5 border border-white/10 hover:border-white/25 flex flex-col items-center justify-center text-center transition-colors"
        >
          <Radio className="w-5 h-5 text-sky-400 mb-1" aria-hidden="true" />
          <span className="text-[11px] font-semibold text-warm-paper">NFC Tap</span>
        </button>

        <a
          href={vcardUrl || `/c/${cardId}.vcf`}
          download
          className="min-h-[44px] p-3 rounded-[12px] bg-white/5 border border-white/10 hover:border-white/25 flex flex-col items-center justify-center text-center transition-colors"
        >
          <Download className="w-5 h-5 text-brand-orange mb-1" aria-hidden="true" />
          <span className="text-[11px] font-semibold text-warm-paper">Save vCard</span>
        </a>
      </div>

      {/* NFC Tap Hint Popup */}
      {showNfcHint && (
        <div className="mb-5 p-3 rounded-[12px] bg-sky-950/40 border border-sky-500/30 text-xs text-sky-200 flex items-start justify-between gap-2">
          <div>
            <span className="font-bold block mb-0.5">NFC Card Sharing</span>
            Hold your physical OneBridge card or phone near the top of the visitor’s phone. NFC opens your card instantly with no app needed.
          </div>
          <button
            type="button"
            onClick={() => setShowNfcHint(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-sky-300 hover:text-white"
            aria-label="Dismiss NFC tip"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Lead Capture CTA */}
      <div className="mb-5">
        <Button
          onClick={() => setIsModalOpen(true)}
          className="w-full min-h-[48px] rounded-[14px] bg-brand-orange text-charcoal font-bold text-sm shadow-md flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.99] transition-transform"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Capture Lead (Offline Ready)
        </Button>
      </div>

      {/* Offline Sync Status & Queue Bar */}
      {pendingCount > 0 && (
        <div className="mb-5 p-3 rounded-[12px] bg-amber-950/40 border border-amber-500/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="text-xs text-amber-200">
              <span className="font-bold">{pendingCount}</span> lead{pendingCount > 1 ? 's' : ''} stored locally (encrypted)
            </span>
          </div>
          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={handleManualSync}
            className="min-h-[44px] px-3 py-1.5 rounded-control text-xs font-bold border border-amber-500/40 text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 flex items-center"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1', isSyncing && 'animate-spin')} aria-hidden="true" />
            Sync Now
          </button>
        </div>
      )}

      {/* Recent Leads Captured on Device */}
      <div className="rounded-[14px] bg-white/5 border border-white/10 p-4 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-warm-paper/70">
            Recent Captured Leads
          </h2>
          <span className="text-[10px] text-warm-paper/40">Encrypted AES-GCM</span>
        </div>

        {recentLeads.length === 0 ? (
          <p className="text-xs text-warm-paper/40 py-2 text-center">
            No leads captured yet on this device.
          </p>
        ) : (
          <div className="divide-y divide-white/5">
            {recentLeads.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-warm-paper block">
                    {item.leadData?.name || 'Visitor'}
                  </span>
                  <span className="text-[11px] text-warm-paper/60 block">
                    {item.leadData?.phone || 'Contact'}
                    {item.leadData?.company ? ` • ${item.leadData.company}` : ''}
                  </span>
                </div>
                <div className="shrink-0">
                  {item.status === 'synced' ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-success/20 text-[#8FD7AE]">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      Synced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      Queued
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Statutory Security Wipe & Offboarding Notice */}
      <footer className="mt-auto pt-4 border-t border-white/10 text-center">
        <p className="text-[11px] text-warm-paper/40 mb-3">
          Identity belongs to {companyName}. Offline leads are encrypted with non-extractable WebCrypto keys and purged after 14 days off-grid.
        </p>
        {onSignOut && (
          <button
            type="button"
            onClick={async () => {
              await executeSecurityWipe();
              onSignOut();
            }}
            className="min-h-[44px] px-4 text-xs font-semibold text-rose-400 hover:text-rose-300 hover:underline"
          >
            Clear Offline Cache & Sign Out
          </button>
        )}
      </footer>

      {/* Modal: Capture Offline Lead */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="capture-lead-title"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-fade-in"
        >
          <div className="w-full max-w-sm rounded-[16px] bg-charcoal border border-white/15 p-5 text-warm-paper shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-white/10">
              <h3 id="capture-lead-title" className="text-sm font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-brand-orange" aria-hidden="true" />
                Capture Visitor Lead
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-warm-paper/60 hover:text-warm-paper"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {leadError && (
              <div className="mb-3 p-2.5 rounded-[8px] bg-error/20 border border-error/40 text-xs text-error">
                {leadError}
              </div>
            )}

            {leadSuccess ? (
              <div className="py-6 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-success/20 text-[#8FD7AE] flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-warm-paper">Lead Saved Securely</p>
                <p className="text-xs text-warm-paper/60">
                  {isOnline ? 'Synced to company leads cloud.' : 'Encrypted offline. Will sync when online.'}
                </p>
              </div>
            ) : (
              <form onSubmit={handleAddLead} className="space-y-3">
                <div>
                  <label htmlFor="lead-name" className="block text-xs font-semibold text-warm-paper/80 mb-1">
                    Visitor Name *
                  </label>
                  <input
                    id="lead-name"
                    type="text"
                    required
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full min-h-[44px] px-3 rounded-[8px] bg-white/5 border border-white/15 text-xs text-warm-paper placeholder:text-warm-paper/30 focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label htmlFor="lead-phone" className="block text-xs font-semibold text-warm-paper/80 mb-1">
                    Phone Number *
                  </label>
                  <input
                    id="lead-phone"
                    type="tel"
                    required
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[44px] px-3 rounded-[8px] bg-white/5 border border-white/15 text-xs text-warm-paper placeholder:text-warm-paper/30 focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label htmlFor="lead-email" className="block text-xs font-semibold text-warm-paper/80 mb-1">
                    Email Address
                  </label>
                  <input
                    id="lead-email"
                    type="email"
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="priya@example.in"
                    className="w-full min-h-[44px] px-3 rounded-[8px] bg-white/5 border border-white/15 text-xs text-warm-paper placeholder:text-warm-paper/30 focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label htmlFor="lead-company" className="block text-xs font-semibold text-warm-paper/80 mb-1">
                    Company
                  </label>
                  <input
                    id="lead-company"
                    type="text"
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    placeholder="e.g. Sharma Enterprises"
                    className="w-full min-h-[44px] px-3 rounded-[8px] bg-white/5 border border-white/15 text-xs text-warm-paper placeholder:text-warm-paper/30 focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div>
                  <label htmlFor="lead-note" className="block text-xs font-semibold text-warm-paper/80 mb-1">
                    Meeting Note
                  </label>
                  <input
                    id="lead-note"
                    type="text"
                    value={leadNote}
                    onChange={(e) => setLeadNote(e.target.value)}
                    placeholder="e.g. Met at Tech Expo"
                    className="w-full min-h-[44px] px-3 rounded-[8px] bg-white/5 border border-white/15 text-xs text-warm-paper placeholder:text-warm-paper/30 focus:outline-none focus:border-brand-orange"
                  />
                </div>

                <div className="pt-1">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={leadConsent}
                      onChange={(e) => setLeadConsent(e.target.checked)}
                      className="mt-0.5 rounded border-white/20 bg-white/5 text-brand-orange focus:ring-0"
                    />
                    <span className="text-[11px] text-warm-paper/70 leading-snug">
                      Visitor granted explicit consent to record contact details under DPDP Act.
                    </span>
                  </label>
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 min-h-[44px] text-xs font-semibold text-warm-paper/70"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 min-h-[44px] bg-brand-orange text-charcoal font-bold text-xs hover:brightness-105"
                  >
                    Save Lead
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
