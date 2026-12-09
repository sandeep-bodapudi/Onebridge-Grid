import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, Lock, MoreHorizontal, Pencil, Plus, Search, UserPlus, Users, WifiOff } from 'lucide-react';
import { Avatar } from './AppShell';
import { cn } from './ActionButton';
import { Button } from './Button';
import { Input } from './Input';
import { Select } from './Select';
import { StatusChip } from './StatusChip';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';
import { SlideOverPanel } from './SlideOverPanel';

export interface SeatItem {
  id: string; // e.g. OB-7KQ2MX-E0001
  tenantId: string;
  title: string;
  branchId?: string | null;
  departmentId?: string | null;
  teamId?: string | null;
  managerSeatId?: string | null;
  personId?: string | null;
  status: 'vacant' | 'invited' | 'active' | 'inactive' | 'offboarded';
  isReadOnly: boolean;
  cardBinding?: {
    cardId?: string | null;
    cardUrl?: string | null;
    qrCodeUrl?: string | null;
    nfcChipId?: string | null;
  } | null;
  /** Name shown on the seat's card (from the cards service). */
  displayName?: string;
  /** Status of the seat's card. */
  cardStatus?: 'draft' | 'pending_approval' | 'published' | 'inactive';
  /** Real visitor page URL of the seat's card. */
  cardPublicUrl?: string;
  /** The card's results over the last 14 days. */
  stats?: { views: number; saves: number; leads: number; daily: number[] };
  createdAt: string;
  updatedAt: string;
}

export interface NewSeatInput {
  title: string;
  name?: string;
  phone?: string;
  email?: string;
  branchId?: string;
  departmentId?: string;
  teamId?: string;
  personId?: string;
  managerSeatId?: string;
}

export interface SeatsManagementLabels {
  title: string;
  subtitle: string;
  addSeat: string;
  addVacantSeat: string;
  emptyTitle: string;
  emptyDesc: string;
  overLimitWarningTitle: string;
  overLimitWarningDesc: string;
  offlineBanner: string;
  assignPerson: string;
  reassignPerson: string;
  statusVacant: string;
  statusInvited: string;
  statusActive: string;
  statusInactive: string;
  statusOffboarded: string;
  readOnlyBadge: string;
  cardBindingTitle: string;
  seatIdLabel: string;
  personAssignedLabel: string;
  noPersonAssigned: string;
  cancel: string;
  save: string;
  assignPersonTitle: string;
  assignPersonDesc: string;
  personIdPlaceholder: string;
  upgradePlan: string;
}

export const defaultSeatsLabelsEn: SeatsManagementLabels = {
  title: 'People',
  subtitle: 'Everyone who meets customers, and the card each of them shares. The cards belong to the company, so nothing is lost when someone leaves.',
  addSeat: 'Add person',
  addVacantSeat: 'Add a card with no person yet',
  emptyTitle: 'No one here yet',
  emptyDesc: 'Add each person who needs a card. The card link, QR codes and leads stay with the company even when people change.',
  overLimitWarningTitle: 'Your plan’s card limit is reached',
  overLimitWarningDesc: 'Extra cards stay visible but cannot be edited. Upgrade your plan to add or change them.',
  offlineBanner: 'You are offline. You are seeing the last list we saved.',
  assignPerson: 'Invite by phone',
  reassignPerson: 'Invite by phone',
  statusVacant: 'Not signed in yet',
  statusInvited: 'Invited',
  statusActive: 'Signed in',
  statusInactive: 'Paused',
  statusOffboarded: 'Left the company',
  readOnlyBadge: 'Read-only',
  cardBindingTitle: 'Card',
  seatIdLabel: 'Card ID',
  personAssignedLabel: 'Person',
  noPersonAssigned: 'No one yet',
  cancel: 'Cancel',
  save: 'Save',
  assignPersonTitle: 'Invite by phone',
  assignPersonDesc: 'Until then, fill in the card details yourself.',
  personIdPlaceholder: 'Name',
  upgradePlan: 'Upgrade plan',
};

export const seatsLabelsHi: Partial<SeatsManagementLabels> = {
  title: 'लोग',
  subtitle: 'ग्राहकों से मिलने वाला हर व्यक्ति और उसका कार्ड। कार्ड कंपनी के हैं, इसलिए कोई कंपनी छोड़े तो कुछ खोता नहीं।',
  addSeat: 'व्यक्ति जोड़ें',
  addVacantSeat: 'बिना व्यक्ति के एक कार्ड जोड़ें',
  emptyTitle: 'अभी यहाँ कोई नहीं है',
  emptyDesc: 'हर उस व्यक्ति को जोड़ें जिसे कार्ड चाहिए। कार्ड लिंक, क्यूआर कोड और लीड कंपनी के पास रहते हैं, चाहे लोग बदलें।',
  overLimitWarningTitle: 'आपकी योजना की कार्ड सीमा पूरी हो गई है',
  overLimitWarningDesc: 'अतिरिक्त कार्ड दिखते रहेंगे पर बदले नहीं जा सकते। जोड़ने या बदलने के लिए योजना अपग्रेड करें।',
  offlineBanner: 'आप ऑफ़लाइन हैं। हमारी सहेजी हुई पिछली सूची दिख रही है।',
  assignPerson: 'फ़ोन से आमंत्रित करें',
  reassignPerson: 'फ़ोन से आमंत्रित करें',
  statusVacant: 'अभी साइन इन नहीं किया',
  statusInvited: 'आमंत्रित',
  statusActive: 'साइन इन किया',
  statusInactive: 'रुका हुआ',
  statusOffboarded: 'कंपनी छोड़ दी',
  readOnlyBadge: 'केवल देखने के लिए',
  cardBindingTitle: 'कार्ड',
  seatIdLabel: 'कार्ड आईडी',
  personAssignedLabel: 'व्यक्ति',
  noPersonAssigned: 'अभी कोई नहीं',
  cancel: 'रद्द करें',
  save: 'सहेजें',
  upgradePlan: 'योजना अपग्रेड करें',
};

export interface SeatsManagementProps {
  seats: SeatItem[];
  total?: number;
  plan?: 'starter' | 'business' | 'enterprise';
  maxSeats?: number;
  isLoading?: boolean;
  isOffline?: boolean;
  error?: string | null;
  labels?: Partial<SeatsManagementLabels>;
  onCreateSeat?: (dto: NewSeatInput) => Promise<void> | void;
  /** Kept for API compatibility; inviting people (F14) is not offered yet. */
  onAssignPerson?: (seatId: string, personId: string) => Promise<void> | void;
  onUpdateStatus?: (seatId: string, status: SeatItem['status']) => Promise<void> | void;
  onArchiveSeat?: (seatId: string) => Promise<void> | void;
  /** Opens the card editor for a seat. */
  onEditCard?: (seatId: string) => void;
  /** F14: invite controls for a seat (send, resend, cancel), shown in the seat's detail panel. */
  renderInvite?: (seat: SeatItem) => React.ReactNode;
  branches?: Array<{ id: string; name: string }>;
  departments?: Array<{ id: string; name: string }>;
  teams?: Array<{ id: string; name: string }>;
  className?: string;
}

type Filter = 'all' | 'live' | 'invited' | 'draft' | 'paused';


const PHONE_PATTERN = /^(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;

export const SeatsManagement: React.FC<SeatsManagementProps> = ({
  seats,
  total = seats.length,
  plan = 'starter',
  maxSeats = plan === 'starter' ? 5 : plan === 'business' ? 1000 : 100000,
  isLoading = false,
  isOffline = false,
  error = null,
  labels: customLabels,
  onCreateSeat,
  onUpdateStatus,
  onArchiveSeat,
  onEditCard,
  renderInvite,
  branches = [],
  departments = [],
  teams = [],
  className,
}) => {
  const labels: SeatsManagementLabels = { ...defaultSeatsLabelsEn, ...customLabels };
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState<NewSeatInput>({ title: '' });
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [managed, setManaged] = useState<SeatItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [branchFilter, setBranchFilter] = useState('');
  // Wide screens show the selected person beside the table; smaller ones open a panel.
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const liveSeats = seats.filter((s) => s.status !== 'offboarded');
  const hasOverLimitSeats = seats.some((s) => s.isReadOnly) || total > maxSeats;
  const atLimit = liveSeats.length >= maxSeats;

  const statusLabel: Record<SeatItem['status'], string> = {
    vacant: labels.statusVacant,
    invited: labels.statusInvited,
    active: labels.statusActive,
    inactive: labels.statusInactive,
    offboarded: labels.statusOffboarded,
  };
  const cardChip = (seat: SeatItem) => {
    if (!seat.cardStatus) return <span className="text-sm text-muted">—</span>;
    if (seat.cardStatus === 'published') return <StatusChip status="published">Live</StatusChip>;
    if (seat.cardStatus === 'pending_approval') return <StatusChip status="info">Waiting for approval</StatusChip>;
    if (seat.cardStatus === 'inactive') return <StatusChip status="archived">Inactive</StatusChip>;
    return <StatusChip status="draft">Draft</StatusChip>;
  };

  const filterOf = (s: SeatItem): Filter =>
    s.status === 'inactive' || s.status === 'offboarded' ? 'paused' : s.status === 'invited' ? 'invited' : s.cardStatus === 'published' ? 'live' : 'draft';
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: seats.length, live: 0, invited: 0, draft: 0, paused: 0 };
    for (const s of seats) c[filterOf(s)]++;
    return c;
  }, [seats]);

  const filterOptions: Array<{ value: Filter; label: string }> = [
    { value: 'all', label: 'Everyone' },
    { value: 'live', label: 'Card live' },
    { value: 'invited', label: 'Invite sent' },
    { value: 'draft', label: 'Not live yet' },
    { value: 'paused', label: 'Paused or left' },
  ];

  const visible = seats.filter((s) => {
    if (filter !== 'all' && filterOf(s) !== filter) return false;
    if (branchFilter && s.branchId !== branchFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [s.displayName, s.title, branches.find((b) => b.id === s.branchId)?.name]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  const nameOf = (seat: SeatItem) => seat.displayName?.trim() || labels.noPersonAssigned;
  const managedSeat = managed ? seats.find((s) => s.id === managed.id) ?? managed : null;
  const branchOf = (seat: SeatItem) => branches.find((b) => b.id === seat.branchId)?.name;

  const validateDraft = (d: NewSeatInput) => {
    const errs: Record<string, string> = {};
    if (!d.title.trim()) errs.title = 'Enter this person’s role, for example Head of sales.';
    if (d.phone && !PHONE_PATTERN.test(d.phone.trim())) errs.phone = 'Enter a 10-digit Indian mobile number.';
    if (d.email && !/^\S+@\S+\.\S+$/.test(d.email.trim())) errs.email = 'Enter an email address like name@company.com.';
    return errs;
  };

  const blurField = (field: keyof NewSeatInput) => {
    const errs = validateDraft(draft);
    setDraftErrors((prev) => ({ ...prev, [field]: errs[field] || '' }));
  };

  const submitDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateDraft(draft);
    setDraftErrors(errs);
    if (Object.values(errs).some(Boolean) || !onCreateSeat) return;
    setSubmitting(true);
    try {
      await onCreateSeat({
        ...draft,
        title: draft.title.trim(),
        name: draft.name?.trim() || undefined,
        phone: draft.phone?.trim() || undefined,
        email: draft.email?.trim() || undefined,
        branchId: draft.branchId || undefined,
        departmentId: draft.departmentId || undefined,
        teamId: draft.teamId || undefined,
      });
      setAddOpen(false);
      setDraft({ title: '' });
      setDraftErrors({});
    } catch {
      // The host shows the error; keep the form open.
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div data-testid="seats-loading" className={cn('space-y-4', className)} aria-busy="true">
        <Skeleton width="40%" height={32} />
        <Skeleton height={44} />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={64} />
        ))}
      </div>
    );
  }

  const selected = seats.find((s) => s.id === selectedId) ?? visible[0] ?? null;
  const live = seats.filter((s) => s.cardStatus === 'published').length;

  const Sparkline: React.FC<{ data?: number[] }> = ({ data }) => {
    const values = data && data.length ? data : new Array(14).fill(0);
    const max = Math.max(4, ...values);
    const pts = values.map((v, i) => `${((i * 64) / (values.length - 1)).toFixed(1)},${(22 - (v / max) * 20).toFixed(1)}`).join(' ');
    const any = values.some((v) => v > 0);
    return (
      <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true" className="shrink-0">
        <polyline points={pts} fill="none" className={any ? 'stroke-action' : 'stroke-line-strong'} strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  };

  const cardPill = (seat: SeatItem) => {
    if (seat.status === 'inactive') return <StatusChip status="warning">Paused</StatusChip>;
    if (seat.status === 'offboarded') return <StatusChip status="archived">{labels.statusOffboarded}</StatusChip>;
    return cardChip(seat);
  };

  const detail = (seat: SeatItem) => (
    <div className="space-y-5" data-testid="manage-seat-panel">
      <div className="flex items-center gap-3.5">
        <Avatar name={seat.displayName || ''} size="xl" />
        <div className="min-w-0">
          <h3 className="text-xl font-bold tracking-tight">{nameOf(seat)}</h3>
          <p className="text-sm text-muted">{seat.title}</p>
        </div>
      </div>
      <div className="text-xs text-muted -mb-3">Last 14 days</div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Views', seat.stats?.views ?? 0],
          ['Saves', seat.stats?.saves ?? 0],
          ['Leads', seat.stats?.leads ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[10px] border border-line bg-selected px-3 py-2.5">
            <div className="text-xl font-bold tabular-nums tracking-tight">{value}</div>
            <div className="text-xs text-muted">{label}</div>
          </div>
        ))}
      </div>
      <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-2.5 text-sm">
        <dt className="text-muted">Branch</dt>
        <dd>{branchOf(seat) || '—'}</dd>
        <dt className="text-muted">Card</dt>
        <dd className="flex flex-wrap items-center gap-2">
          {cardPill(seat)}
          {seat.cardPublicUrl && seat.cardStatus === 'published' ? (
            <a href={seat.cardPublicUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-2">
              Open card <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ) : null}
        </dd>
        <dt className="text-muted">Card link</dt>
        <dd>
          {seat.cardPublicUrl && seat.cardStatus === 'published' ? (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(seat.cardPublicUrl as string).then(() => {
                  setCopiedId(seat.id);
                  setTimeout(() => setCopiedId((id) => (id === seat.id ? null : id)), 2000);
                });
              }}
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold underline underline-offset-2"
            >
              {copiedId === seat.id ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              {copiedId === seat.id ? 'Link copied' : 'Copy link'}
            </button>
          ) : (
            <span className="text-muted">Available once the card is live</span>
          )}
        </dd>
        <dt className="text-muted">Sign-in</dt>
        <dd>{statusLabel[seat.status]}</dd>
        <dt className="text-muted">{labels.seatIdLabel}</dt>
        <dd className="font-mono text-xs break-all pt-0.5">{seat.id}</dd>
      </dl>

      {seat.isReadOnly ? (
        <p className="text-sm px-3 py-3 rounded-[10px] bg-status-new-bg border border-warning/40">
          This card cannot be edited because the company is over its plan limit. Upgrade to edit it.
        </p>
      ) : seat.status !== 'offboarded' ? (
        <div className="space-y-2">
          {onEditCard ? (
            <Button variant="primary" isFullWidth onClick={() => onEditCard(seat.id)}>
              Edit card in studio
            </Button>
          ) : null}
          {onUpdateStatus ? (
            <Button
              variant="secondary"
              isFullWidth
              aria-label={`${seat.status === 'inactive' ? 'Reactivate' : 'Pause'} the card of ${seat.displayName || seat.title}`}
              onClick={async () => {
                const status: SeatItem['status'] = seat.status === 'inactive' ? (seat.personId ? 'active' : 'vacant') : 'inactive';
                await onUpdateStatus(seat.id, status);
              }}
            >
              {seat.status === 'inactive' ? 'Reactivate card' : 'Pause card'}
            </Button>
          ) : null}
          {renderInvite ? (
            renderInvite(seat)
          ) : (
            <p className="flex items-start gap-2 text-[13px] text-muted pt-1">
              <UserPlus className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <span className="font-semibold">{labels.assignPersonTitle}</span> is coming soon. {labels.assignPersonDesc}
              </span>
            </p>
          )}
          {onArchiveSeat ? (
            <Button
              variant="ghost"
              isFullWidth
              onClick={() => {
                void onArchiveSeat(seat.id);
                setManaged(null);
              }}
              data-testid="offboard-seat-button"
              className="text-status-lost-text border border-status-lost-text/30 hover:bg-error/10"
            >
              {seat.displayName ? `${seat.displayName} left the company?` : 'Someone left the company?'}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className={cn('space-y-6 text-ink', className)}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl md:text-[28px] md:leading-9 font-bold tracking-tight">{labels.title}</h2>
          <p className="text-sm text-muted mt-1">
            {seats.length > 0 ? `${liveSeats.length} ${liveSeats.length === 1 ? 'card' : 'cards'} · ${live} live` : labels.subtitle}
          </p>
        </div>
        {onCreateSeat ? (
          <Button variant="primary" onClick={() => setAddOpen(true)} disabled={atLimit} data-testid="add-seat-button" className="gap-2 self-start sm:self-auto">
            <Plus className="w-4 h-4" aria-hidden="true" />
            {labels.addSeat}
          </Button>
        ) : null}
      </div>

      {isOffline ? (
        <div role="status" aria-live="polite" className="flex items-center gap-3 px-4 py-3 rounded-[10px] border border-warning/40 bg-status-new-bg text-sm">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          {labels.offlineBanner}
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="flex items-center gap-3 px-4 py-3 rounded-[10px] border border-error/40 bg-error/10 text-sm">
          <AlertTriangle className="w-4 h-4 text-error shrink-0" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      {hasOverLimitSeats ? (
        <div
          role="region"
          aria-label="Plan limit warning"
          data-testid="over-limit-banner"
          className="flex items-start gap-3 px-4 py-4 rounded-[10px] border border-warning/40 bg-status-new-bg"
        >
          <Lock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="text-sm font-bold">
              {labels.overLimitWarningTitle} ({total} of {maxSeats})
            </div>
            <p className="text-sm opacity-80">{labels.overLimitWarningDesc}</p>
          </div>
        </div>
      ) : null}

      {seats.length === 0 ? (
        <EmptyState
          data-testid="seats-empty-state"
          icon={<Users className="w-6 h-6" aria-hidden="true" />}
          title={labels.emptyTitle}
          description={labels.emptyDesc}
          actionLabel={onCreateSeat ? labels.addSeat : undefined}
          onAction={onCreateSeat ? () => setAddOpen(true) : undefined}
        />
      ) : (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative lg:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" aria-hidden="true" />
              <label htmlFor="seats-search" className="sr-only">
                Search people
              </label>
              <Input id="seats-search" type="search" placeholder="Search by name, role or branch" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
            </div>
            <div role="group" aria-label="Filter by card" className="flex flex-wrap gap-0.5 p-[3px] rounded-[10px] bg-selected border border-line self-start">
              {filterOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter(opt.value)}
                  aria-pressed={filter === opt.value}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-[13px] font-bold transition-colors',
                    filter === opt.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                  )}
                >
                  {opt.label}
                  <span className="ml-1.5 tabular-nums font-semibold">{counts[opt.value] || 0}</span>
                </button>
              ))}
            </div>
            {branches.length > 1 ? (
              <div className="lg:ml-auto lg:w-56">
                <label htmlFor="seats-branch" className="sr-only">
                  Branch
                </label>
                <Select
                  id="seats-branch"
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  options={[{ value: '', label: 'All branches' }, ...branches.map((b) => ({ value: b.id, label: b.name }))]}
                />
              </div>
            ) : null}
          </div>

          <div className={cn('grid gap-4 items-start', wide && 'lg:grid-cols-[minmax(0,1fr)_340px]')}>
            <div className="rounded-[14px] border border-line bg-surface overflow-hidden">
              {visible.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm opacity-70">No one matches this search.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="hidden md:table-header-group">
                    <tr className="text-left text-xs font-bold text-muted">
                      <th scope="col" className="px-5 py-3.5 font-bold">{labels.personAssignedLabel}</th>
                      <th scope="col" className="px-4 py-3.5 font-bold hidden xl:table-cell">Branch</th>
                      <th scope="col" className="px-4 py-3.5 font-bold">{labels.cardBindingTitle}</th>
                      <th scope="col" className="px-4 py-3.5 font-bold text-right">Views</th>
                      <th scope="col" className="px-4 py-3.5 font-bold text-right">Leads</th>
                      <th scope="col" className="px-4 py-3.5"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((seat) => {
                      const isSel = selected?.id === seat.id;
                      return (
                        <tr
                          key={seat.id}
                          data-testid={`seat-card-${seat.id}`}
                          onClick={() => {
                            setSelectedId(seat.id);
                            if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(min-width: 1024px)').matches) setManaged(seat);
                          }}
                          className={cn(
                            'border-t border-line cursor-pointer transition-colors',
                            isSel ? 'bg-action/[0.07] shadow-[inset_3px_0_0_rgb(var(--action))]' : 'hover:bg-selected',
                            seat.isReadOnly && 'opacity-80'
                          )}
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <Avatar name={seat.displayName || ''} />
                              <div className="min-w-0">
                                <div className={cn("font-bold", !seat.displayName && "text-muted font-semibold")}>{nameOf(seat)}</div>
                                <div className="text-[13px] text-muted">{seat.title}</div>
                                <div className="md:hidden mt-1.5 flex flex-wrap items-center gap-2">
                                  {cardPill(seat)}
                                  <span className="text-xs text-muted tabular-nums">{seat.stats?.views ?? 0} views · {seat.stats?.leads ?? 0} leads</span>
                                </div>
                              </div>
                              {seat.isReadOnly ? (
                                <span data-testid={`readonly-badge-${seat.id}`} className="shrink-0">
                                  <StatusChip status="warning">{labels.readOnlyBadge}</StatusChip>
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 hidden xl:table-cell text-muted">{branchOf(seat) || '—'}</td>
                          <td className="px-4 py-3.5 hidden md:table-cell">{cardPill(seat)}</td>
                          <td className="px-4 py-3.5 hidden md:table-cell">
                            <div className="flex items-center justify-end gap-2.5">
                              <Sparkline data={seat.stats?.daily} />
                              <span className="font-bold tabular-nums w-7 text-right">{seat.stats?.views ?? 0}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 hidden md:table-cell text-right font-bold tabular-nums">{seat.stats?.leads ?? 0}</td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedId(seat.id);
                                setManaged(seat);
                              }}
                              aria-label={`Manage ${nameOf(seat)}, ${seat.title}`}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-[9px] border border-line opacity-70 hover:opacity-100 lg:hidden"
                            >
                              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                            </button>
                            {onEditCard && !seat.isReadOnly && seat.status !== 'offboarded' ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditCard(seat.id);
                                }}
                                aria-label={`Edit card for ${nameOf(seat)}`}
                                className="w-9 h-9 hidden lg:inline-flex items-center justify-center rounded-[9px] border border-line opacity-70 hover:opacity-100"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {selected && wide ? (
              <aside aria-label={`Details for ${nameOf(selected)}`} className="sticky top-0 rounded-[14px] border border-line bg-surface p-5">
                {detail(selected)}
              </aside>
            ) : null}
          </div>
        </>
      )}

      {/* Add seat */}
      <SlideOverPanel
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title={labels.addSeat}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)} disabled={submitting}>
              {labels.cancel}
            </Button>
            <Button variant="primary" type="submit" form="add-seat-form" isLoading={submitting} data-testid="add-seat-submit">
              {labels.addSeat}
            </Button>
          </>
        }
      >
        <form id="add-seat-form" onSubmit={submitDraft} noValidate className="space-y-4">
          <p className="text-sm text-muted">
            The card is created straight away as a draft. Fill in the rest now or later in the card editor.
          </p>
          {(
            [
              { key: 'title', label: 'Role', required: true, placeholder: 'Head of sales', type: 'text', autoComplete: 'organization-title' },
              { key: 'name', label: 'Full name', placeholder: 'Rohit Deshmukh', type: 'text', autoComplete: 'name' },
              { key: 'phone', label: 'Mobile number', placeholder: '98220 12345', type: 'tel', autoComplete: 'tel', hint: 'Shown on the card for Call and WhatsApp.' },
              { key: 'email', label: 'Email', placeholder: 'rohit@company.com', type: 'email', autoComplete: 'email' },
            ] as const
          ).map((f) => (
            <div key={f.key} className="space-y-1">
              <label htmlFor={`seat-${f.key}`} className="block text-sm font-semibold">
                {f.label}
                {'required' in f && f.required ? <span className="text-error"> *</span> : <span className="font-normal text-muted"> (optional)</span>}
              </label>
              <Input
                id={`seat-${f.key}`}
                type={f.type}
                autoComplete={f.autoComplete}
                placeholder={f.placeholder}
                value={(draft[f.key] as string) || ''}
                hasError={Boolean(draftErrors[f.key])}
                aria-invalid={Boolean(draftErrors[f.key]) || undefined}
                aria-describedby={draftErrors[f.key] ? `seat-${f.key}-error` : 'hint' in f ? `seat-${f.key}-hint` : undefined}
                onChange={(e) => {
                  setDraft({ ...draft, [f.key]: e.target.value });
                  if (draftErrors[f.key]) setDraftErrors({ ...draftErrors, [f.key]: '' });
                }}
                onBlur={() => blurField(f.key)}
              />
              {draftErrors[f.key] ? (
                <p id={`seat-${f.key}-error`} className="text-sm text-error">
                  {draftErrors[f.key]}
                </p>
              ) : 'hint' in f ? (
                <p id={`seat-${f.key}-hint`} className="text-xs text-muted">
                  {f.hint}
                </p>
              ) : null}
            </div>
          ))}
          {branches.length > 0 ? (
            <div className="space-y-1">
              <label htmlFor="seat-branch" className="block text-sm font-semibold">
                Branch <span className="font-normal text-muted">(optional)</span>
              </label>
              <Select
                id="seat-branch"
                value={draft.branchId || ''}
                onChange={(e) => setDraft({ ...draft, branchId: e.target.value })}
                options={[{ value: '', label: 'No branch' }, ...branches.map((b) => ({ value: b.id, label: b.name }))]}
              />
            </div>
          ) : null}
          {departments.length > 0 ? (
            <div className="space-y-1">
              <label htmlFor="seat-department" className="block text-sm font-semibold">
                Department <span className="font-normal text-muted">(optional)</span>
              </label>
              <Select
                id="seat-department"
                value={draft.departmentId || ''}
                onChange={(e) => setDraft({ ...draft, departmentId: e.target.value })}
                options={[{ value: '', label: 'No department' }, ...departments.map((d) => ({ value: d.id, label: d.name }))]}
              />
            </div>
          ) : null}
          {teams.length > 0 ? (
            <div className="space-y-1">
              <label htmlFor="seat-team" className="block text-sm font-semibold">
                Team <span className="font-normal text-muted">(optional)</span>
              </label>
              <Select
                id="seat-team"
                value={draft.teamId || ''}
                onChange={(e) => setDraft({ ...draft, teamId: e.target.value })}
                options={[{ value: '', label: 'No team' }, ...teams.map((t) => ({ value: t.id, label: t.name }))]}
              />
            </div>
          ) : null}
        </form>
      </SlideOverPanel>

      {/* Manage seat (phones and tablets; wide screens show the detail beside the table) */}
      {!wide ? (
        <SlideOverPanel isOpen={Boolean(managedSeat)} onClose={() => setManaged(null)} title={managedSeat ? nameOf(managedSeat) : ''}>
          {managedSeat ? detail(managedSeat) : null}
        </SlideOverPanel>
      ) : null}
    </div>
  );
};
