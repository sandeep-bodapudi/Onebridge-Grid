import { TurnstileWidget } from './TurnstileWidget';
import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Power,
  SearchX,
  Send,
  UserPlus,
  UserRoundX,
  WifiOff,
  X,
} from 'lucide-react';
import { KeystoneTag } from './KeystoneTag';
import { avatarColour } from './AppShell';
import { DEFAULT_BRAND, getTemplateStyle } from './visitor-card-templates';

export interface PublicCardPerson {
  name: string;
  designation: string;
  photoUrl?: string;
  phone?: string;
  email?: string;
  bio?: string;
}

export interface PublicCardCompany {
  id: string;
  businessId: string;
  name: string;
  logoUrl?: string;
  brandColours?: {
    band: string;
    accent?: string;
    text: string;
  };
}

export interface PublicCardBranch {
  id: string;
  name: string;
  address?: string;
  mapPin?: { lat: number; lng: number };
}

export interface PublicCardSection {
  type: string;
  order: number;
  content: Record<string, unknown>;
}

export interface PublicCardActions {
  saveContactUrl: string;
  whatsappUrl?: string;
  callUrl?: string;
  emailUrl?: string;
  directionsUrl?: string;
}

export interface PublicCardOffboardedDetails {
  personName?: string;
  customMessage?: string;
  successorName?: string;
  successorMessageUrl?: string;
  redirectUrl?: string;
}

export interface VisitorCardData {
  cardId: string;
  slug: string;
  status: 'published' | 'draft' | 'pending_approval' | 'inactive' | 'unactivated' | 'offboarded' | 'deactivated' | 'lapsed';
  templateId: string;
  language: 'en' | 'hi';
  verifiedBadge: boolean;
  person?: PublicCardPerson;
  company: PublicCardCompany;
  branch?: PublicCardBranch;
  sections: PublicCardSection[];
  actions: PublicCardActions;
  offboardedDetails?: PublicCardOffboardedDetails;
}

export interface SharebackSubmitData {
  name: string;
  phone: string;
  email?: string;
  company?: string;
  note?: string;
  consent: boolean;
  source?: 'qr' | 'nfc' | 'link';
  sourceTag?: string;
  turnstileToken?: string;
}

export interface VisitorCardProps {
  data?: VisitorCardData;
  state?: 'ready' | 'loading' | 'unactivated' | 'inactive' | 'offboarded' | 'deactivated' | 'plan_lapsed' | 'not_found';
  companyName?: string;
  offboardedDetails?: PublicCardOffboardedDetails;
  isSlowConnection?: boolean;
  theme?: 'light' | 'dark' | 'system';
  privacyNoticeUrl?: string;
  /** Cloudflare Turnstile site key. Without it (local development) no check is shown. */
  turnstileSiteKey?: string;
  source?: 'qr' | 'nfc' | 'link';
  sourceTag?: string;
  onSaveContact?: (data: { cardId: string; slug: string }) => void;
  onCtaClick?: (cta: 'whatsapp' | 'call' | 'email' | 'directions') => void;
  onSharebackSubmit?: (data: SharebackSubmitData) => Promise<{ success: boolean; message?: string } | void>;
}

const copy = {
  en: {
    saveContact: 'Save contact',
    whatsapp: 'WhatsApp',
    call: 'Call',
    email: 'Email',
    directions: 'Directions',
    verifiedChip: 'Verified business',
    sharebackTitle: 'Share your details',
    sharebackSubtitle: 'Get a call back. No app or login needed.',
    sharebackTrigger: 'Share your details back',
    website: 'Website',
    namePlaceholder: 'Your name',
    phonePlaceholder: 'Mobile number',
    emailPlaceholder: 'Email address (optional)',
    companyPlaceholder: 'Company name (optional)',
    notePlaceholder: 'Add a quick note (optional)',
    consentCheckbox: 'I agree to share my details with this company',
    privacyNoticeLink: 'Privacy notice',
    sendShareback: 'Send contact',
    sendingShareback: 'Sending...',
    sharebackSuccessTitle: 'Details shared',
    sharebackSuccessBody: (name: string) => `Your details have been shared with ${name}.`,
    sendAnother: 'Send another response',
    dismiss: 'Dismiss',
    offlineError: 'You are currently offline. Please reconnect to send your details.',
    sharebackError: 'Failed to share details. Please try again.',
    spamCheckNote: 'This form is protected by a bot check so only real enquiries get through.',
    spamCheckFailed: 'We could not run the bot check. Check your connection and try again.',
    nameRequired: 'Please enter your name.',
    phoneRequired: 'Please enter a valid mobile number.',
    consentRequired: 'You must agree to share your details.',
    switchToHindi: 'Switch to Hindi (हिंदी)',
    switchToEnglish: 'Switch to English',
    slowConnection: 'Slow connection. Showing cached card.',
    cardInactiveTitle: 'This card is inactive',
    cardInactiveBody: (co: string) => `Please contact ${co} directly. No personal details are shown.`,
    cardUnactivatedTitle: 'This card is not active yet',
    cardUnactivatedBody: 'If this is your card, tap it on your own phone while signed in to activate it.',
    cardNotFoundTitle: 'This card link does not exist',
    cardNotFoundBody: 'Check the link, or scan the QR code again. If someone shared it with you, ask them for a new link.',
    cardPlanLapsedTitle: "This company's plan has lapsed",
    cardPlanLapsedBody: 'Please contact the company directly. No personal details are shown.',
    movedOnTitle: (name: string) => `${name} has moved on`,
    movedOnBody: (successor?: string) => (successor ? `${successor} can help you.` : 'Please contact the company directly.'),
    messageSuccessor: (successor: string) => `Message ${successor}`,
    about: 'About',
    products: 'Products',
    services: 'Services',
    links: 'Links',
    facility: 'Head works & plant',
    closeSheet: 'Close',
    madeWith: 'Made with OneBridge Grid',
  },
  hi: {
    saveContact: 'संपर्क सहेजें',
    whatsapp: 'व्हाट्सएप',
    call: 'कॉल करें',
    email: 'ईमेल',
    directions: 'दिशा-निर्देश',
    verifiedChip: 'सत्यापित व्यवसाय',
    sharebackTitle: 'अपना विवरण साझा करें',
    sharebackSubtitle: 'इस कार्डधारक के साथ अपना संपर्क विवरण साझा करें। किसी ऐप की आवश्यकता नहीं है।',
    sharebackTrigger: 'अपना विवरण भेजें',
    website: 'वेबसाइट',
    namePlaceholder: 'आपका नाम',
    phonePlaceholder: 'मोबाइल नंबर',
    emailPlaceholder: 'ईमेल पता (वैकल्पिक)',
    companyPlaceholder: 'कंपनी का नाम (वैकल्पिक)',
    notePlaceholder: 'संक्षिप्त विवरण लिखें (वैकल्पिक)',
    consentCheckbox: 'मैं इस कंपनी के साथ अपना विवरण साझा करने के लिए सहमत हूँ',
    privacyNoticeLink: 'गोपनीयता सूचना',
    sendShareback: 'विवरण भेजें',
    sendingShareback: 'भेजा जा रहा है...',
    sharebackSuccessTitle: 'विवरण साझा किया गया',
    sharebackSuccessBody: (name: string) => `आपका विवरण ${name} के साथ साझा कर दिया गया है।`,
    sendAnother: 'एक और विवरण भेजें',
    dismiss: 'बंद करें',
    offlineError: 'आप ऑफ़लाइन हैं। विवरण भेजने के लिए कृपया इंटरनेट से जुड़ें।',
    sharebackError: 'विवरण भेजने में विफल। कृपया पुनः प्रयास करें।',
    spamCheckNote: 'यह फ़ॉर्म बॉट जाँच से सुरक्षित है, ताकि केवल असली पूछताछ पहुँचे।',
    spamCheckFailed: 'बॉट जाँच नहीं हो सकी। अपना कनेक्शन देखें और फिर कोशिश करें।',
    nameRequired: 'कृपया अपना नाम दर्ज करें।',
    phoneRequired: 'कृपया मान्य मोबाइल नंबर दर्ज करें।',
    consentRequired: 'विवरण साझा करने के लिए सहमति आवश्यक है।',
    switchToHindi: 'हिंदी में देखें',
    switchToEnglish: 'अंग्रेज़ी में देखें (English)',
    slowConnection: 'धीमा इंटरनेट कनेक्शन। सहेजा गया कार्ड दिखाया जा रहा है।',
    cardInactiveTitle: 'यह कार्ड निष्क्रिय है',
    cardInactiveBody: (co: string) => `कृपया सीधे ${co} से संपर्क करें। कोई व्यक्तिगत विवरण नहीं दिखाया गया है।`,
    cardUnactivatedTitle: 'यह कार्ड अभी सक्रिय नहीं है',
    cardUnactivatedBody: 'यदि यह आपका कार्ड है, तो इसे सक्रिय करने के लिए लॉग इन करते हुए अपने फ़ोन पर टैप करें।',
    cardNotFoundTitle: 'यह कार्ड लिंक मौजूद नहीं है',
    cardNotFoundBody: 'लिंक जांचें या QR कोड फिर से स्कैन करें।',
    cardPlanLapsedTitle: 'कंपनी की योजना समाप्त हो गई है',
    cardPlanLapsedBody: 'कृपया सीधे कंपनी से संपर्क करें। कोई व्यक्तिगत विवरण नहीं दिखाया गया है।',
    movedOnTitle: (name: string) => `${name} जा चुके हैं`,
    movedOnBody: (successor?: string) => (successor ? `${successor} आपकी सहायता कर सकते हैं।` : 'कृपया सीधे कंपनी से संपर्क करें।'),
    messageSuccessor: (successor: string) => `${successor} को संदेश भेजें`,
    about: 'परिचय',
    products: 'उत्पाद',
    services: 'सेवाएं',
    links: 'लिंक',
    facility: 'शाखा व कार्यालय',
    closeSheet: 'बंद करें',
    madeWith: 'OneBridge Grid द्वारा निर्मित',
  },
};

type Copy = (typeof copy)['en'];

/** Square-noded span between two points; animates on success (fades under reduced motion). */
const ConnectionSpan: React.FC<{ from: string; to: string }> = ({ from, to }) => (
  <div className="flex items-center gap-2 w-full" aria-hidden="true">
    <span className="w-10 h-10 shrink-0 rounded-control bg-ink text-page flex items-center justify-center text-sm font-bold">
      {from}
    </span>
    <span className="relative flex-1 h-[2px] bg-line overflow-hidden">
      <span className="absolute inset-0 bg-action animate-span-fill" />
    </span>
    <span className="w-10 h-10 shrink-0 rounded-control bg-action text-on-action flex items-center justify-center text-sm font-bold">
      {to}
    </span>
  </div>
);

const ICONS = {
  call: <Phone className="w-5 h-5" aria-hidden="true" />,
  email: <Mail className="w-5 h-5" aria-hidden="true" />,
  directions: <MapPin className="w-5 h-5" aria-hidden="true" />,
  website: <Globe className="w-5 h-5" aria-hidden="true" />,
};

const StatePage: React.FC<{
  icon: React.ReactNode;
  title: string;
  body: string;
  footer: string;
  children?: React.ReactNode;
  themeClass: string;
}> = ({ icon, title, body, footer, children, themeClass }) => (
  <div className={`min-h-screen flex flex-col items-center justify-center px-4 py-10 font-body ${themeClass}`}>
    <div className="w-full max-w-[400px] text-center space-y-4">
      <div className="w-14 h-14 mx-auto rounded-control border border-line bg-selected flex items-center justify-center text-muted">
        {icon}
      </div>
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-ink leading-relaxed">{body}</p>
      {children}
      <div className="pt-6">
        <div className="flex items-center" aria-hidden="true">
          <span className="w-1 h-1 bg-line-strong" />
          <span className="flex-1 h-px bg-line-strong" />
          <span className="w-1 h-1 bg-line-strong" />
        </div>
        <p className="pt-3 text-xs text-muted">{footer}</p>
      </div>
    </div>
  </div>
);

export const VisitorCard: React.FC<VisitorCardProps> = ({
  data,
  state = 'ready',
  companyName,
  offboardedDetails: propOffboardedDetails,
  isSlowConnection = false,
  theme = 'light',
  privacyNoticeUrl,
  turnstileSiteKey,
  source,
  sourceTag,
  onSaveContact,
  onCtaClick,
  onSharebackSubmit,
}) => {
  const [lang, setLang] = useState<'en' | 'hi'>(data?.language || 'en');
  const t: Copy = copy[lang];
  const [sheetOpen, setSheetOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', company: '', note: '', consent: false });
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; phone?: string; consent?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkToken, setCheckToken] = useState<string | null>(null);
  const [checkFailed, setCheckFailed] = useState(false);
  const [checkReset, setCheckReset] = useState(0);
  const [sharebackStatus, setSharebackStatus] = useState<'idle' | 'success'>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sheetTitleId = useId();

  useEffect(() => {
    if (!sheetOpen) return;
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSheetOpen(false);
        return;
      }
      if (e.key === 'Tab' && sheetRef.current) {
        const items = sheetRef.current.querySelectorAll<HTMLElement>('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])');
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      triggerRef.current?.focus();
    };
  }, [sheetOpen]);

  const validate = (f: typeof form) => ({
    name: f.name.trim() ? undefined : t.nameRequired,
    phone: f.phone.replace(/\D/g, '').length >= 8 ? undefined : t.phoneRequired,
    consent: f.consent ? undefined : t.consentRequired,
  });

  const handleSharebackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setFormError(t.offlineError);
      return;
    }
    const errs = validate(form);
    setFieldErrors(errs);
    const firstError = errs.name || errs.phone || errs.consent;
    if (firstError) {
      setFormError(firstError);
      return;
    }
    if (turnstileSiteKey && !checkToken) {
      setFormError(t.spamCheckFailed);
      setCheckFailed(true);
      setCheckReset((n) => n + 1);
      return;
    }
    setIsSubmitting(true);
    try {
      if (onSharebackSubmit) {
        const res = await onSharebackSubmit({
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          company: form.company.trim() || undefined,
          note: form.note.trim() || undefined,
          consent: form.consent,
          source,
          sourceTag,
          turnstileToken: checkToken ?? undefined,
        });
        if (res && res.success === false) {
          setFormError(res.message || t.sharebackError);
          setCheckReset((n) => n + 1);
          return;
        }
      }
      setSharebackStatus('success');
      setForm({ name: '', phone: '', email: '', company: '', note: '', consent: false });
      setFieldErrors({});
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t.sharebackError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const effectiveState =
    state !== 'ready'
      ? (state === 'deactivated' ? 'offboarded' : state)
      : data?.status === 'inactive' || data?.status === 'draft' || data?.status === 'pending_approval'
        ? 'inactive'
        : data?.status === 'unactivated'
          ? 'unactivated'
          : data?.status === 'offboarded' || data?.status === 'deactivated'
            ? 'offboarded'
            : data?.status === 'lapsed'
              ? 'plan_lapsed'
              : 'ready';

  const resolvedCompanyName = companyName || data?.company?.name || 'OneBridge';
  const effectiveOffboardedDetails = propOffboardedDetails || data?.offboardedDetails;
  const isDark = theme === 'dark' || data?.templateId === 'keystone-dark';
  const themeClass = isDark ? 'theme-dark dark bg-page text-ink' : 'bg-page text-ink';

  if (effectiveState === 'loading') {
    return (
      <div className={`min-h-screen flex flex-col items-center font-body ${themeClass}`} data-testid="visitor-card-skeleton" aria-busy="true">
        <div className="w-full max-w-[440px] animate-pulse motion-reduce:animate-none">
          <div className="h-56 bg-selected" />
          <div className="grid grid-cols-3 gap-px bg-line">
            <div className="h-16 bg-page" />
            <div className="h-16 bg-page" />
            <div className="h-16 bg-page" />
          </div>
          <div className="p-4 space-y-3">
            <div className="h-20 bg-selected rounded-panel" />
            <div className="h-28 bg-selected rounded-panel" />
          </div>
        </div>
      </div>
    );
  }

  if (effectiveState === 'unactivated') {
    return (
      <StatePage
        themeClass={themeClass}
        icon={<Power className="w-6 h-6" aria-hidden="true" />}
        title={t.cardUnactivatedTitle}
        body={t.cardUnactivatedBody}
        footer="OneBridge Grid"
      />
    );
  }

  if (effectiveState === 'inactive') {
    return (
      <StatePage
        themeClass={themeClass}
        icon={<Ban className="w-6 h-6" aria-hidden="true" />}
        title={t.cardInactiveTitle}
        body={t.cardInactiveBody(resolvedCompanyName)}
        footer="OneBridge Grid"
      />
    );
  }



  if (effectiveState === 'offboarded') {
    const personName = effectiveOffboardedDetails?.personName || 'This person';
    const successorName = effectiveOffboardedDetails?.successorName;
    const successorUrl = effectiveOffboardedDetails?.successorMessageUrl || effectiveOffboardedDetails?.redirectUrl;
    const departureMessage = effectiveOffboardedDetails?.customMessage || t.movedOnBody(successorName);
    return (
      <StatePage
        themeClass={themeClass}
        icon={<UserRoundX className="w-6 h-6" aria-hidden="true" />}
        title={t.movedOnTitle(personName)}
        body={departureMessage}
        footer={`${resolvedCompanyName} · OneBridge Grid`}
      >
        {successorName && successorUrl ? (
          <a
            href={successorUrl}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[52px] bg-action text-on-action font-bold rounded-control"
          >
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
            {t.messageSuccessor(successorName)}
          </a>
        ) : null}
      </StatePage>
    );
  }

  if (effectiveState === 'not_found') {
    return (
      <StatePage
        themeClass={themeClass}
        icon={<SearchX className="w-6 h-6" aria-hidden="true" />}
        title={t.cardNotFoundTitle}
        body={t.cardNotFoundBody}
        footer="OneBridge Grid"
      />
    );
  }

  if (effectiveState === 'plan_lapsed') {
    const companyProfileUrl = data?.company?.businessId ? `/o/${data.company.businessId}` : undefined;
    return (
      <StatePage
        themeClass={themeClass}
        icon={<Lock className="w-6 h-6" aria-hidden="true" />}
        title={t.cardPlanLapsedTitle}
        body={t.cardPlanLapsedBody}
        footer={`${resolvedCompanyName} · OneBridge Grid`}
      >
        {companyProfileUrl ? (
          <a
            href={companyProfileUrl}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[52px] bg-action text-on-action font-bold rounded-control"
          >
            <Globe className="w-5 h-5" aria-hidden="true" />
            {resolvedCompanyName}
          </a>
        ) : null}
      </StatePage>
    );
  }

  if (!data) return null;

  const bandColour = data.company?.brandColours?.band || DEFAULT_BRAND.band;
  const style = getTemplateStyle(data.templateId, bandColour, data.company?.brandColours?.text);
  const person = data.person || { name: 'Cardholder', designation: '' };
  const company = data.company;
  const branch = data.branch;
  const linkItems = (data.sections.find((x) => (x.type === 'links' || x.type === 'social_links') && Array.isArray(x.content?.items))?.content?.items ??
    []) as Array<{ url?: string }>;
  const websiteUrl = linkItems.find((l) => typeof l.url === 'string' && /^https?:\/\//.test(l.url))?.url;
  const initials = person.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const tiles = [
    data.actions.callUrl ? { key: 'call' as const, href: data.actions.callUrl, label: t.call, external: false } : null,
    data.actions.emailUrl ? { key: 'email' as const, href: data.actions.emailUrl, label: t.email, external: false } : null,
    data.actions.directionsUrl ? { key: 'directions' as const, href: data.actions.directionsUrl, label: t.directions, external: true } : null,
    websiteUrl ? { key: 'website' as const, href: websiteUrl, label: t.website, external: true } : null,
  ].filter(Boolean) as Array<{ key: 'call' | 'email' | 'directions' | 'website'; href: string; label: string; external: boolean }>;

  const sectionTitle = 'text-[13px] font-extrabold text-muted mb-2.5';
  const sectionBox = '';
  const firstName = person.name.split(/\s+/)[0] || person.name;

  const PLACE_TYPES = ['facility', 'branch', 'company_info', 'branch_map'];

  const renderSection = (section: PublicCardSection, idx: number) => {
    const c = section.content || {};
    if (section.type === 'about' && c.text && c.text !== person.bio) {
      return (
        <section key={idx} className={sectionBox}>
          <h2 className={sectionTitle}>{t.about}</h2>
          <p className="text-sm leading-relaxed text-ink">{String(c.text)}</p>
        </section>
      );
    }
    if ((section.type === 'products' || section.type === 'services') && Array.isArray(c.items)) {
      const items = c.items as Array<{ name?: string; description?: string; price?: string }>;
      return (
        <section key={idx} className={sectionBox}>
          <h2 className={sectionTitle}>{section.type === 'products' ? t.products : t.services}</h2>
          <ul className="grid gap-2">
            {items.map((item, i) => (
              <li
                key={i}
                className="flex items-start justify-between gap-3 px-3.5 py-3 rounded-xl border border-line bg-surface"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{item.name}</div>
                  {item.description ? <div className="text-sm text-muted">{item.description}</div> : null}
                </div>
                {item.price ? <span className="text-sm font-extrabold shrink-0">{item.price}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      );
    }
    if (PLACE_TYPES.includes(section.type)) {
      // Company info and branch map describe the same place: show one block, at the first of them.
      if (data.sections.find((x) => PLACE_TYPES.includes(x.type)) !== section) return null;
      const placeSections = data.sections.filter((x) => PLACE_TYPES.includes(x.type)).map((x) => x.content || {});
      const address = (placeSections.map((x) => x.address).find(Boolean) as string | undefined) || branch?.address;
      const gstin = placeSections.map((x) => x.gstin).find(Boolean) as string | undefined;
      if (!address && !gstin) return null;
      return (
        <section key={idx} className={sectionBox}>
          <h2 className={sectionTitle}>{t.facility}</h2>
          {address ? <p className="text-sm leading-relaxed text-ink">{address}</p> : null}
          {gstin ? <p className="mt-1 text-sm font-mono">GSTIN: {gstin}</p> : null}
        </section>
      );
    }
    if ((section.type === 'links' || section.type === 'social_links') && Array.isArray(c.items)) {
      const links = c.items as Array<{ title?: string; url?: string }>;
      return (
        <section key={idx} className={sectionBox}>
          <h2 className={sectionTitle}>{t.links}</h2>
          <ul className="grid gap-2">
            {links.map((link, i) => (
              <li key={i}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 min-h-[48px] px-3 rounded-panel border border-line bg-page text-sm font-semibold hover:border-line-strong"
                >
                  <span className="truncate">{link.title || link.url}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    if (section.type === 'custom_fields' && Array.isArray(c.items)) {
      const items = c.items as Array<{ label: string; value: string; type?: string }>;
      return (
        <section key={idx} className={sectionBox} data-testid="card-custom-fields-section">
          <h2 className={sectionTitle}>{c.title ? String(c.title) : 'Additional details'}</h2>
          <dl className="grid gap-2">
            {items.map((item, i) => (
              <div key={i} className="flex justify-between items-center py-1 border-b border-line/30 text-sm">
                <dt className="text-muted">{item.label}</dt>
                <dd className="font-medium text-ink">
                  {item.type === 'url' || item.type === 'link' || /^https?:\/\//i.test(item.value) ? (
                    <a href={item.value} target="_blank" rel="noopener noreferrer" className="text-link hover:underline inline-flex items-center gap-1">
                      {item.value} <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    item.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      );
    }
    return null;
  };

  return (
    <div className={`min-h-screen flex flex-col items-center font-body ${themeClass}`}>
      <article
        data-testid="card-frame"
        data-template={data.templateId}
        className={`relative w-full max-w-[440px] min-h-screen sm:min-h-0 sm:my-6 sm:rounded-sheet sm:border border-line overflow-hidden bg-page ${style.frameClass}`}
      >
        {isSlowConnection ? (
          <div role="status" className="flex items-center justify-center gap-2 px-4 py-2 bg-status-new-bg text-sm">
            <WifiOff className="w-4 h-4" aria-hidden="true" />
            {t.slowConnection}
          </div>
        ) : null}

        <header data-testid="card-header" className={`relative px-5 pt-5 pb-6 ${style.headerClass}`} style={style.headerStyle}>
          <div className={`flex items-center justify-between gap-3 min-h-[44px] ${style.textClass}`} style={style.textStyle}>
            {company?.logoUrl ? (
              <img src={company.logoUrl} alt={`${company.name} logo`} className="max-h-8 max-w-[140px] object-contain" />
            ) : (
              <span className="text-xs font-bold opacity-90">{company?.name}</span>
            )}
            <button
              data-testid="language-toggle"
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-black/15 text-current text-xs font-bold hover:bg-black/25"
              aria-label={lang === 'en' ? t.switchToHindi : t.switchToEnglish}
            >
              {lang === 'en' ? 'हिन्दी' : 'EN'}
            </button>
          </div>

          <div
            className="mt-5 w-[84px] h-[84px] rounded-[22px] overflow-hidden flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.25)]"
            style={{ background: person.photoUrl ? undefined : avatarColour(person.name) }}
          >
            {person.photoUrl ? (
              <img src={person.photoUrl} alt={person.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-[28px] font-extrabold text-on-action" aria-hidden="true">
                {initials}
              </span>
            )}
          </div>

          <div className={`mt-4 ${style.textClass}`} style={style.textStyle}>
            <h1 className="text-[30px] leading-[1.05] font-bold tracking-[-0.03em] break-words">{person.name}</h1>
            {person.designation ? <p className="text-[15px] mt-1 opacity-90">{person.designation}</p> : null}
            <div className="flex flex-wrap items-center gap-2 mt-3 text-[13px] font-semibold">
              {data.verifiedBadge ? (
                <span data-testid="verified-tag" className="inline-flex">
                  <KeystoneTag label={lang === 'hi' ? 'सत्यापित' : 'Verified'} aria-label={t.verifiedChip} role="img" className="bg-action text-on-action text-[11px] px-2 py-0.5 [&_svg]:fill-on-action" />
                </span>
              ) : null}
              <span className="opacity-90">
                {company?.name}
                {branch?.name ? ` · ${branch.name}` : ''}
              </span>
            </div>
          </div>
          {/* The span deck: a solid line along the base of the band */}
          <span
            aria-hidden="true"
            data-span-line="true"
            className={`absolute inset-x-0 bottom-0 h-[5px] ${data.templateId === 'bridge-orange' ? 'bg-ink' : 'bg-action'}`}
          />
        </header>

        {style.stripeColour ? <div aria-hidden="true" className="h-1" style={{ backgroundColor: style.stripeColour }} /> : null}

        {tiles.length > 0 ? (
          <nav
            aria-label="Quick contact actions"
            className="grid gap-2 p-4 bg-surface"
            style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}
          >
            {tiles.map((tile) => (
              <a
                key={tile.key}
                href={tile.href}
                onClick={() => (tile.key === 'website' ? undefined : onCtaClick?.(tile.key))}
                target={tile.external ? '_blank' : undefined}
                rel={tile.external ? 'noopener noreferrer' : undefined}
                className="min-h-[64px] flex flex-col items-center justify-center gap-1.5 rounded-xl bg-selected text-xs font-bold hover:bg-line transition-colors"
              >
                {ICONS[tile.key]}
                {tile.label}
              </a>
            ))}
          </nav>
        ) : null}

        <div className="px-[18px] pt-2 pb-32 space-y-[18px]">
          {person.bio ? (
            <section>
              <h2 className={sectionTitle}>{t.about}</h2>
              <p className="text-sm leading-relaxed text-ink">{person.bio}</p>
            </section>
          ) : null}

          {data.sections?.filter((x) => !PLACE_TYPES.includes(x.type)).map(renderSection)}

          <section data-testid="shareback-panel" aria-label={t.sharebackTitle}>
            <button
              ref={triggerRef}
              type="button"
              onClick={() => {
                setSharebackStatus('idle');
                setFormError(null);
                setSheetOpen(true);
              }}
              aria-haspopup="dialog"
              className="w-full flex items-center gap-3 p-3.5 rounded-[14px] bg-surface border border-line-strong text-ink text-left hover:bg-selected transition-colors"
            >
              <span className="w-[38px] h-[38px] rounded-[10px] bg-action inline-flex items-center justify-center shrink-0">
                <Send className="w-[18px] h-[18px] text-on-action" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold">{lang === 'en' ? `Share your details with ${firstName}` : t.sharebackTrigger}</span>
                <span className="block text-xs opacity-70">{t.sharebackSubtitle}</span>
              </span>
            </button>
          </section>

          {data.sections?.filter((x) => PLACE_TYPES.includes(x.type)).map(renderSection)}

          <footer className="pt-4 flex justify-center">
            <span className="font-mono text-[11px] text-muted border border-line rounded-md px-2 py-1">
              {company?.businessId ? (
                <>
                  <span>{company.businessId}</span>
                  {' · '}
                </>
              ) : null}
              {t.madeWith}
            </span>
          </footer>
        </div>

        <div
          data-testid="visitor-action-bar"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] z-30 flex gap-2 px-3.5 pt-6 bg-gradient-to-t from-page from-70% to-transparent"
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          <a
            href={data.actions.saveContactUrl}
            onClick={() => onSaveContact?.({ cardId: data.cardId, slug: data.slug })}
            className="flex-1 min-h-[52px] bg-action text-on-action font-extrabold text-[15px] rounded-[14px] flex items-center justify-center gap-2 hover:bg-action-hover shadow-[0_8px_24px_rgba(246,135,19,0.35)]"
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" />
            {t.saveContact}
          </a>
          {data.actions.whatsappUrl ? (
            <a
              href={data.actions.whatsappUrl}
              onClick={() => onCtaClick?.('whatsapp')}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.whatsapp}
              className="w-[52px] min-h-[52px] rounded-[14px] bg-surface border border-line-strong text-ink flex items-center justify-center hover:bg-selected shrink-0"
            >
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </article>

      {sheetOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSheetOpen(false);
          }}
        >
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={sheetTitleId}
            tabIndex={-1}
            className="w-full max-w-[440px] max-h-[92vh] overflow-y-auto bg-page text-ink rounded-t-sheet shadow-sheet focus:outline-none"
            style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
          >
            <div className="sticky top-0 flex items-center justify-between gap-3 px-5 py-3 bg-page border-b border-line">
              <h2 id={sheetTitleId} className="text-base font-bold">
                {t.sharebackTitle}
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="w-11 h-11 flex items-center justify-center rounded-control hover:bg-selected"
                aria-label={t.closeSheet}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {sharebackStatus === 'success' ? (
              <div data-testid="shareback-success" className="px-5 py-6 space-y-4 text-center" role="status">
                <ConnectionSpan from="✓" to={initials || '•'} />
                <h3 className="text-lg font-bold">{t.sharebackSuccessTitle}</h3>
                <p className="text-sm text-ink">{t.sharebackSuccessBody(person.name)}</p>
                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSheetOpen(false)}
                    className="min-h-[48px] rounded-control bg-ink text-page text-sm font-bold"
                  >
                    {t.dismiss}
                  </button>
                  <button
                    type="button"
                    data-testid="shareback-dismiss"
                    onClick={() => setSharebackStatus('idle')}
                    className="min-h-[44px] text-sm font-semibold underline underline-offset-2"
                  >
                    {t.sendAnother}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSharebackSubmit} noValidate className="px-5 pt-4 space-y-4">
                <p className="text-sm text-ink">{t.sharebackSubtitle}</p>
                {formError ? (
                  <div role="alert" className="flex items-start gap-2 px-3 py-3 rounded-panel border border-error/40 bg-error/10 text-sm">
                    <AlertTriangle className="w-4 h-4 text-error shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                ) : null}
                {(
                  [
                    { key: 'name', label: t.namePlaceholder, type: 'text', autoComplete: 'name', required: true },
                    { key: 'phone', label: t.phonePlaceholder, type: 'tel', autoComplete: 'tel', required: true },
                    { key: 'email', label: t.emailPlaceholder, type: 'email', autoComplete: 'email' },
                    { key: 'company', label: t.companyPlaceholder, type: 'text', autoComplete: 'organization' },
                    { key: 'note', label: t.notePlaceholder, type: 'text' },
                  ] as const
                ).map((f) => {
                  const err = (fieldErrors as Record<string, string | undefined>)[f.key];
                  return (
                    <div key={f.key} className="space-y-1">
                      <label htmlFor={`shareback-${f.key}`} className="block text-sm font-semibold">
                        {f.label}
                        {'required' in f && f.required ? (
                          <span className="text-error" aria-hidden="true">
                            {' '}
                            *
                          </span>
                        ) : null}
                      </label>
                      <input
                        id={`shareback-${f.key}`}
                        name={f.key}
                        type={f.type}
                        autoComplete={'autoComplete' in f ? f.autoComplete : undefined}
                        inputMode={f.key === 'phone' ? 'tel' : undefined}
                        required={'required' in f && f.required}
                        aria-required={'required' in f && f.required ? true : undefined}
                        aria-invalid={err ? true : undefined}
                        value={form[f.key]}
                        onChange={(e) => {
                          setForm({ ...form, [f.key]: e.target.value });
                          if (err) setFieldErrors({ ...fieldErrors, [f.key]: undefined });
                        }}
                        onBlur={() => {
                          if (f.key === 'name' || f.key === 'phone') {
                            const errs = validate(form);
                            setFieldErrors((prev) => ({ ...prev, [f.key]: form[f.key] ? errs[f.key] : prev[f.key as 'name' | 'phone'] }));
                          }
                        }}
                        className={`w-full min-h-[48px] px-3 text-base rounded-control border bg-page text-ink focus:outline-none focus:border-ink focus:ring-1 focus:ring-ink ${err ? 'border-error' : 'border-line'}`}
                      />
                    </div>
                  );
                })}
                <label className="flex items-start gap-3 text-sm cursor-pointer min-h-[44px]">
                  <input
                    id="shareback-consent"
                    name="consent"
                    type="checkbox"
                    required
                    checked={form.consent}
                    onChange={(e) => {
                      setForm({ ...form, consent: e.target.checked });
                      if (fieldErrors.consent) setFieldErrors({ ...fieldErrors, consent: undefined });
                    }}
                    className="mt-0.5 w-5 h-5 shrink-0 accent-ink"
                    aria-required="true"
                    aria-label={t.consentCheckbox}
                  />
                  <span className="leading-snug">
                    {t.consentCheckbox}.{' '}
                    <a href={privacyNoticeUrl || '/privacy'} target="_blank" rel="noopener noreferrer" className="underline font-semibold">
                      {t.privacyNoticeLink}
                    </a>
                  </span>
                </label>
                {turnstileSiteKey ? (
                  <TurnstileWidget
                    siteKey={turnstileSiteKey}
                    onToken={(tok) => {
                      setCheckToken(tok);
                      if (tok) setCheckFailed(false);
                    }}
                    onError={() => setCheckFailed(true)}
                    resetKey={checkReset}
                  />
                ) : null}
                {checkFailed ? <p role="alert" className="text-sm text-ink">{t.spamCheckFailed}</p> : null}
                {turnstileSiteKey ? <p className="text-xs text-muted">{t.spamCheckNote}</p> : null}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[56px] rounded-control bg-action text-on-action text-base font-bold disabled:opacity-60 hover:bg-action-hover"
                >
                  {isSubmitting ? t.sendingShareback : t.sendShareback}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
