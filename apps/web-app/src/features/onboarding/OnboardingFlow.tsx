import React, { useState, useMemo, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Button,
  Input,
  Select,
  SpanCard,
  OfflineBanner,
  EmptyState,
  StatusChip,
  SpanLine,
  PhoneFramePreview,
  KeystoneTag,
} from '@onebridge/ui-kit';
import { DEFAULT_BRAND } from '@onebridge/ui-kit/src/components/visitor-card-templates';
import { validateBrandContrast } from './contrast';

export type OnboardingStep =
  | 'company_details'
  | 'plan_selection'
  | 'brand_setup'
  | 'first_card'
  | 'complete';

export interface OnboardingFlowLabels {
  title: string;
  stepLabel?: string;
  ofLabel?: string;
  stepDetailsTitle: string;
  stepDetailsWhy: string;
  stepPlanTitle: string;
  stepBrandTitle: string;
  stepBrandWhy: string;
  stepCardTitle: string;
  stepCardWhy: string;
  stepCompleteTitle: string;
  companyNameLabel: string;
  companyNamePlaceholder: string;
  industryLabel: string;
  industryPlaceholder: string;
  sizeLabel: string;
  sizeOptions?: { value: string; label: string }[];
  cityLabel: string;
  cityPlaceholder: string;
  gstinLabel: string;
  gstinHint: string;
  optionalLabel?: string;
  gstinPlaceholder: string;
  slugPreviewLabel: string;
  freePlanTitle: string;
  freePlanPrice: string;
  freePlanDescription: string;
  starterPlanTitle: string;
  starterPlanPrice: string;
  starterPlanDescription: string;
  businessPlanTitle: string;
  businessPlanPrice: string;
  businessPlanDescription: string;
  selectedLabel?: string;
  selectPlanButton: string;
  primaryColorLabel: string;
  logoFileLabel: string;
  logoFileHint: string;
  logoFileTooBig: string;
  contrastCheckLabel?: string;
  passesAaLabel?: string;
  autoAdjustedLabel?: string;
  previewTitle: string;
  previewCompanyNameFallback?: string;
  firstMemberLabel?: string;
  previewCityFallback?: string;
  contrastNotice: string;
  cardholderNameLabel: string;
  cardholderNamePlaceholder: string;
  cardholderRoleLabel: string;
  cardholderRolePlaceholder: string;
  cardholderPhoneLabel: string;
  cardholderPhoneHint: string;
  cardholderEmailLabel: string;
  phoneError: string;
  emailError: string;
  nextButton: string;
  backButton: string;
  skipButton: string;
  launchButton: string;
  readyBadgeLabel?: string;
  completeMessage: string;
  completeNoCardMessage: string;
  cardLinkLabel: string;
  qrAlt: string;
  shareOnWhatsApp: string;
  whatsAppMessage: string;
  goToDashboard: string;
  timeToFirstCardLabel: string;
  offlineNotice: string;
  emptyStateMessage: string;
  gstinError: string;
  requiredFieldsError: string;
}

export interface OnboardingFormData {
  name: string;
  industry: string;
  size: string;
  city: string;
  gstin?: string;
  slug?: string;
  plan: 'free' | 'starter' | 'business';
  brandColours: {
    /** The colour of the company band on cards and the website. */
    primary: string;
    /** A readable text colour on the band, chosen automatically. */
    text: string;
    accent: string;
  };
  /** A logo chosen on this device; it is uploaded once the company exists. */
  logoFile?: File;
  firstCardName: string;
  firstCardRole: string;
  firstCardPhone: string;
  firstCardEmail: string;
}

/** What the page learns when the company and card are created, shown on the last step. */
export interface OnboardingResult {
  cardUrl?: string;
  companyUrl?: string;
}

export interface OnboardingFlowProps {
  step?: OnboardingStep;
  initialStep?: OnboardingStep;
  labels: OnboardingFlowLabels;
  /** Show the plan step. Off while billing is off for the pilot. */
  showPlanStep?: boolean;
  paymentAfterFirstCard?: boolean;
  isLoading?: boolean;
  isOffline?: boolean;
  isEmpty?: boolean;
  error?: string | null;
  /** Create the company. Return null when it failed (the page shows the error) so setup stays on this step. */
  onComplete?: (data: OnboardingFormData, timeToFirstCardSeconds: number) => void | OnboardingResult | null | Promise<void | OnboardingResult | null>;
  /** The owner chose to leave the last step. */
  onFinish?: () => void;
  onCancel?: () => void;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PHONE_REGEX = /^(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const defaultSizeOptions = [
  { value: '1-10', label: '1 to 10 people' },
  { value: '11-50', label: '11 to 50 people' },
  { value: '51-200', label: '51 to 200 people' },
  { value: '201-500', label: '201 to 500 people' },
  { value: '500+', label: 'More than 500 people' },
];

const labelClass = 'block text-sm font-bold text-ink mb-1';
const errorClass = 'text-sm font-semibold text-status-lost-text mt-1';

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  step: controlledStep,
  initialStep = 'company_details',
  labels,
  showPlanStep = false,
  paymentAfterFirstCard = false,
  isLoading = false,
  isOffline = false,
  isEmpty = false,
  error: externalError,
  onComplete,
  onFinish,
}) => {
  const [internalStep, setInternalStep] = useState<OnboardingStep>(initialStep);
  const currentStep = controlledStep ?? internalStep;

  const [formData, setFormData] = useState<OnboardingFormData>({
    name: '',
    industry: '',
    size: '1-10',
    city: '',
    gstin: '',
    plan: 'starter',
    brandColours: {
      primary: DEFAULT_BRAND.band,
      text: DEFAULT_BRAND.textOnBand,
      accent: DEFAULT_BRAND.accent,
    },
    firstCardName: '',
    firstCardRole: '',
    firstCardPhone: '',
    firstCardEmail: '',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [startTime] = useState<number>(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [qrImage, setQrImage] = useState<string>('');

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  const shareLink = result?.cardUrl || result?.companyUrl || '';
  useEffect(() => {
    let cancelled = false;
    if (!shareLink) return;
    // Drawn on this device, so it works without a network.
    QRCode.toDataURL(shareLink, { width: 240, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setQrImage(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [shareLink]);

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const clearError = (field: string) => {
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleNameChange = (name: string) => {
    setFormData((prev) => ({ ...prev, name, slug: slugify(name) }));
    clearError('name');
  };

  const contrastResult = useMemo(() => validateBrandContrast(formData.brandColours.primary), [formData.brandColours.primary]);

  const stepsOrder: OnboardingStep[] = useMemo(() => {
    if (!showPlanStep) return ['company_details', 'brand_setup', 'first_card', 'complete'];
    // A free company profile has no seats, so there is no first card to set up.
    if (formData.plan === 'free') return ['company_details', 'plan_selection', 'brand_setup', 'complete'];
    if (paymentAfterFirstCard) return ['company_details', 'brand_setup', 'first_card', 'plan_selection', 'complete'];
    return ['company_details', 'plan_selection', 'brand_setup', 'first_card', 'complete'];
  }, [showPlanStep, paymentAfterFirstCard, formData.plan]);

  const stepIndex = Math.max(0, stepsOrder.indexOf(currentStep));
  const stepProgressPercent = Math.round(((stepIndex + 1) / stepsOrder.length) * 100);

  const goToNextStep = () => {
    if (stepIndex < stepsOrder.length - 1) setInternalStep(stepsOrder[stepIndex + 1]);
  };

  const goToPreviousStep = () => {
    if (stepIndex > 0) setInternalStep(stepsOrder[stepIndex - 1]);
  };

  const validateCompanyDetails = () => {
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) errors.name = labels.requiredFieldsError;
    if (!formData.city.trim()) errors.city = labels.requiredFieldsError;
    if (formData.gstin && formData.gstin.trim() && !GSTIN_REGEX.test(formData.gstin.trim())) errors.gstin = labels.gstinError;
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateCard = () => {
    const errors: Record<string, string> = {};
    if (formData.firstCardPhone.trim() && !PHONE_REGEX.test(formData.firstCardPhone.trim())) errors.phone = labels.phoneError;
    if (formData.firstCardEmail.trim() && !EMAIL_REGEX.test(formData.firstCardEmail.trim())) errors.email = labels.emailError;
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleBlurField = (field: string) => {
    if (field === 'name' && !formData.name.trim()) {
      setFormErrors((prev) => ({ ...prev, name: labels.requiredFieldsError }));
    } else if (field === 'city' && !formData.city.trim()) {
      setFormErrors((prev) => ({ ...prev, city: labels.requiredFieldsError }));
    } else if (field === 'gstin' && formData.gstin && formData.gstin.trim() && !GSTIN_REGEX.test(formData.gstin.trim())) {
      setFormErrors((prev) => ({ ...prev, gstin: labels.gstinError }));
    }
  };

  const setPrimary = (primary: string) => {
    const check = validateBrandContrast(primary);
    setFormData((prev) => ({ ...prev, brandColours: { ...prev.brandColours, primary, text: check.recommendedTextColor } }));
  };

  const handleLogoFile = (file: File | undefined) => {
    clearError('logo');
    if (!file) {
      setFormData((prev) => ({ ...prev, logoFile: undefined }));
      setLogoPreview('');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setFormErrors((prev) => ({ ...prev, logo: labels.logoFileTooBig }));
      return;
    }
    setFormData((prev) => ({ ...prev, logoFile: file }));
    setLogoPreview(URL.createObjectURL(file));
  };

  const [launching, setLaunching] = useState(false);

  const runLaunch = async (data: OnboardingFormData) => {
    if (launching) return;
    const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    setLaunching(true);
    try {
      const outcome = await onComplete?.(data, durationSec);
      if (outcome === null) return;
      setElapsedSeconds(durationSec);
      setResult(outcome ?? null);
      setInternalStep('complete');
    } finally {
      setLaunching(false);
    }
  };

  const handleLaunch = () => {
    if (validateCard()) void runLaunch(formData);
  };

  // Skipping the card creates the company only; the owner adds a card from the dashboard later.
  const handleSkipCard = () => {
    setFormErrors({});
    void runLaunch({ ...formData, firstCardName: '', firstCardRole: '', firstCardPhone: '', firstCardEmail: '' });
  };

  if (isEmpty) {
    return (
      <div data-testid="onboarding-empty" className="p-8">
        <EmptyState message={labels.emptyStateMessage} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div data-testid="onboarding-loading" className="p-8 flex justify-center">
        <SpanCard isLoading className="w-full max-w-lg min-h-[128px]" />
      </div>
    );
  }

  const sizeOptionsList = labels.sizeOptions || defaultSizeOptions;
  const stepNumberText = `${labels.stepLabel || 'Step'} ${stepIndex + 1} ${labels.ofLabel || 'of'} ${stepsOrder.length}`;
  const previewName = formData.name || labels.previewCompanyNameFallback || 'Company name';
  const whatsAppHref = shareLink ? `https://wa.me/?text=${encodeURIComponent(`${labels.whatsAppMessage} ${shareLink}`)}` : '';

  return (
    <div className="w-full max-w-5xl mx-auto p-4 md:p-8 space-y-6" data-testid="onboarding-container">
      {isOffline && (
        <div data-testid="onboarding-offline">
          <OfflineBanner message={labels.offlineNotice} />
        </div>
      )}

      {externalError && (
        <div
          data-testid="onboarding-external-error"
          role="alert"
          className="p-3 rounded-control bg-status-lost-bg text-status-lost-text font-bold text-sm border border-status-lost-text"
        >
          {externalError}
        </div>
      )}

      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl md:text-2xl font-bold text-ink tracking-tight">{labels.title}</h1>
          <div className="text-sm font-semibold text-muted shrink-0">{stepNumberText}</div>
        </div>
        <SpanLine progressPercent={stepProgressPercent} className="my-2" />
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className={currentStep === 'complete' ? 'lg:col-span-12' : 'lg:col-span-7'}>
          {currentStep === 'company_details' && (
            <SpanCard className="space-y-5" data-testid="step-company-details">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-ink">{labels.stepDetailsTitle}</h2>
                <p className="text-sm text-muted">{labels.stepDetailsWhy}</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="ob-company-name" className={labelClass}>
                    {labels.companyNameLabel} *
                  </label>
                  <Input
                    id="ob-company-name"
                    data-testid="input-company-name"
                    type="text"
                    autoComplete="organization"
                    hasError={Boolean(formErrors.name)}
                    placeholder={labels.companyNamePlaceholder}
                    value={formData.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    onBlur={() => handleBlurField('name')}
                  />
                  {formErrors.name && (
                    <p className={errorClass} data-testid="error-company-name">
                      {formErrors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ob-industry" className={labelClass}>
                      {labels.industryLabel}
                    </label>
                    <Input
                      id="ob-industry"
                      data-testid="input-industry"
                      type="text"
                      placeholder={labels.industryPlaceholder}
                      value={formData.industry}
                      onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                    />
                  </div>

                  <div>
                    <label htmlFor="ob-size" className={labelClass}>
                      {labels.sizeLabel}
                    </label>
                    <Select
                      id="ob-size"
                      data-testid="select-size"
                      options={sizeOptionsList}
                      value={formData.size}
                      onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ob-city" className={labelClass}>
                    {labels.cityLabel} *
                  </label>
                  <Input
                    id="ob-city"
                    data-testid="input-city"
                    type="text"
                    autoComplete="address-level2"
                    hasError={Boolean(formErrors.city)}
                    placeholder={labels.cityPlaceholder}
                    value={formData.city}
                    onChange={(e) => {
                      setFormData({ ...formData, city: e.target.value });
                      clearError('city');
                    }}
                    onBlur={() => handleBlurField('city')}
                  />
                  {formErrors.city && (
                    <p className={errorClass} data-testid="error-city">
                      {formErrors.city}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="ob-gstin" className={labelClass}>
                    {labels.gstinLabel} {labels.optionalLabel || '(optional)'}
                  </label>
                  <Input
                    id="ob-gstin"
                    data-testid="input-gstin"
                    type="text"
                    maxLength={15}
                    aria-describedby="ob-gstin-hint"
                    hasError={Boolean(formErrors.gstin)}
                    className="font-mono uppercase"
                    placeholder={labels.gstinPlaceholder}
                    value={formData.gstin}
                    onChange={(e) => {
                      setFormData({ ...formData, gstin: e.target.value.toUpperCase() });
                      clearError('gstin');
                    }}
                    onBlur={() => handleBlurField('gstin')}
                  />
                  <p id="ob-gstin-hint" className="text-sm text-muted mt-1">
                    {labels.gstinHint}
                  </p>
                  {formErrors.gstin && (
                    <p className={errorClass} data-testid="error-gstin">
                      {formErrors.gstin}
                    </p>
                  )}
                </div>

                {formData.name && (
                  <div className="bg-selected p-3 rounded-control text-sm flex flex-wrap items-center justify-between gap-2 border border-line">
                    <span className="font-bold text-muted">{labels.slugPreviewLabel}:</span>
                    <span className="font-mono font-bold text-ink break-all">onebridge.in/{formData.slug || slugify(formData.name)}</span>
                  </div>
                )}
              </div>

              <div className="pt-4 flex justify-end">
                <Button
                  data-testid="btn-next-details"
                  variant="primary"
                  onClick={() => {
                    if (validateCompanyDetails()) goToNextStep();
                  }}
                >
                  {labels.nextButton}
                </Button>
              </div>
            </SpanCard>
          )}

          {currentStep === 'plan_selection' && (
            <SpanCard className="space-y-5" data-testid="step-plan-selection">
              <h2 className="text-base font-bold text-ink">{labels.stepPlanTitle}</h2>

              <div role="radiogroup" aria-label={labels.stepPlanTitle} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    ['free', labels.freePlanTitle, labels.freePlanPrice, labels.freePlanDescription],
                    ['starter', labels.starterPlanTitle, labels.starterPlanPrice, labels.starterPlanDescription],
                    ['business', labels.businessPlanTitle, labels.businessPlanPrice, labels.businessPlanDescription],
                  ] as const
                ).map(([plan, title, price, description]) => (
                  <button
                    key={plan}
                    type="button"
                    role="radio"
                    aria-checked={formData.plan === plan}
                    data-testid={`plan-${plan}-card`}
                    onClick={() => setFormData({ ...formData, plan })}
                    className={`text-left p-4 rounded-panel border-2 cursor-pointer min-h-[44px] transition-colors motion-reduce:transition-none ${
                      formData.plan === plan ? 'border-ink bg-selected' : 'border-line hover:border-line-strong'
                    }`}
                  >
                    <span className="flex justify-between items-start mb-2 gap-2">
                      <span className="font-bold text-sm text-ink">{title}</span>
                      {formData.plan === plan && <StatusChip status="info">{labels.selectedLabel || 'Selected'}</StatusChip>}
                    </span>
                    <span className="block text-lg font-bold text-ink mb-2">{price}</span>
                    <span className="block text-sm text-muted">{description}</span>
                  </button>
                ))}
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="secondary" onClick={goToPreviousStep}>
                  {labels.backButton}
                </Button>
                <Button data-testid="btn-next-plan" variant="primary" onClick={goToNextStep}>
                  {labels.nextButton}
                </Button>
              </div>
            </SpanCard>
          )}

          {currentStep === 'brand_setup' && (
            <SpanCard className="space-y-5" data-testid="step-brand-setup">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-ink">{labels.stepBrandTitle}</h2>
                <p className="text-sm text-muted">{labels.stepBrandWhy}</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="ob-primary-hex" className={labelClass}>
                    {labels.primaryColorLabel}
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      data-testid="input-primary-color"
                      type="color"
                      aria-label={labels.primaryColorLabel}
                      className="w-11 h-11 rounded-control cursor-pointer border border-line-strong p-1 bg-surface"
                      value={formData.brandColours.primary}
                      onChange={(e) => setPrimary(e.target.value)}
                    />
                    <Input
                      id="ob-primary-hex"
                      data-testid="input-primary-hex"
                      type="text"
                      className="font-mono"
                      value={formData.brandColours.primary}
                      onChange={(e) => setPrimary(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ob-logo" className={labelClass}>
                    {labels.logoFileLabel} {labels.optionalLabel || '(optional)'}
                  </label>
                  <input
                    id="ob-logo"
                    data-testid="input-logo-file"
                    type="file"
                    accept="image/png,image/svg+xml,image/webp"
                    aria-describedby="ob-logo-hint"
                    className="block w-full min-h-[44px] text-sm text-ink file:mr-3 file:min-h-[44px] file:px-4 file:rounded-control file:border file:border-line-strong file:bg-surface file:text-ink file:font-bold"
                    onChange={(e) => handleLogoFile(e.target.files?.[0])}
                  />
                  <p id="ob-logo-hint" className="text-sm text-muted mt-1">
                    {labels.logoFileHint}
                  </p>
                  {formErrors.logo && (
                    <p className={errorClass} data-testid="error-logo">
                      {formErrors.logo}
                    </p>
                  )}
                </div>

                <div data-testid="contrast-feedback" className="p-3 rounded-control bg-selected border border-line space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-ink">{labels.contrastCheckLabel || 'Text colour check'}</span>
                    <StatusChip status={contrastResult.isAccessible ? 'success' : 'warning'}>
                      {contrastResult.ratio.toFixed(1)}:1 ({contrastResult.isAccessible ? labels.passesAaLabel || 'Easy to read' : labels.autoAdjustedLabel || 'Text colour adjusted'})
                    </StatusChip>
                  </div>
                  {contrastResult.warning && (
                    <p className="text-sm text-ink font-semibold" data-testid="contrast-warning">
                      {contrastResult.warning}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-4 flex flex-wrap justify-between gap-3">
                <Button variant="secondary" onClick={goToPreviousStep}>
                  {labels.backButton}
                </Button>
                <div className="flex flex-wrap gap-3">
                  {formData.plan !== 'free' && (
                    <Button data-testid="btn-skip-brand" variant="ghost" onClick={goToNextStep}>
                      {labels.skipButton}
                    </Button>
                  )}
                  <Button data-testid="btn-next-brand" variant="primary" onClick={formData.plan === 'free' ? handleLaunch : goToNextStep}>
                    {formData.plan === 'free' ? labels.launchButton : labels.nextButton}
                  </Button>
                </div>
              </div>
            </SpanCard>
          )}

          {currentStep === 'first_card' && (
            <SpanCard className="space-y-5" data-testid="step-first-card">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-ink">{labels.stepCardTitle}</h2>
                <p className="text-sm text-muted">{labels.stepCardWhy}</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="ob-card-name" className={labelClass}>
                    {labels.cardholderNameLabel} *
                  </label>
                  <Input
                    id="ob-card-name"
                    data-testid="input-cardholder-name"
                    type="text"
                    autoComplete="name"
                    placeholder={labels.cardholderNamePlaceholder}
                    value={formData.firstCardName}
                    onChange={(e) => setFormData({ ...formData, firstCardName: e.target.value })}
                  />
                </div>

                <div>
                  <label htmlFor="ob-card-role" className={labelClass}>
                    {labels.cardholderRoleLabel} *
                  </label>
                  <Input
                    id="ob-card-role"
                    data-testid="input-cardholder-role"
                    type="text"
                    autoComplete="organization-title"
                    placeholder={labels.cardholderRolePlaceholder}
                    value={formData.firstCardRole}
                    onChange={(e) => setFormData({ ...formData, firstCardRole: e.target.value })}
                  />
                </div>

                <div>
                  <label htmlFor="ob-card-phone" className={labelClass}>
                    {labels.cardholderPhoneLabel}
                  </label>
                  <Input
                    id="ob-card-phone"
                    data-testid="input-cardholder-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    aria-describedby="ob-card-phone-hint"
                    hasError={Boolean(formErrors.phone)}
                    value={formData.firstCardPhone}
                    onChange={(e) => {
                      setFormData({ ...formData, firstCardPhone: e.target.value });
                      clearError('phone');
                    }}
                  />
                  <p id="ob-card-phone-hint" className="text-sm text-muted mt-1">
                    {labels.cardholderPhoneHint}
                  </p>
                  {formErrors.phone && (
                    <p className={errorClass} data-testid="error-phone">
                      {formErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="ob-card-email" className={labelClass}>
                    {labels.cardholderEmailLabel}
                  </label>
                  <Input
                    id="ob-card-email"
                    data-testid="input-cardholder-email"
                    type="email"
                    autoComplete="email"
                    hasError={Boolean(formErrors.email)}
                    value={formData.firstCardEmail}
                    onChange={(e) => {
                      setFormData({ ...formData, firstCardEmail: e.target.value });
                      clearError('email');
                    }}
                  />
                  {formErrors.email && (
                    <p className={errorClass} data-testid="error-email">
                      {formErrors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-4 flex flex-wrap justify-between gap-3">
                <Button variant="secondary" onClick={goToPreviousStep}>
                  {labels.backButton}
                </Button>
                <div className="flex flex-wrap gap-3">
                  <Button data-testid="btn-skip-card" variant="ghost" onClick={handleSkipCard} disabled={launching}>
                    {labels.skipButton}
                  </Button>
                  <Button data-testid="btn-launch-org" variant="primary" onClick={handleLaunch} disabled={launching}>
                    {labels.launchButton}
                  </Button>
                </div>
              </div>
            </SpanCard>
          )}

          {currentStep === 'complete' && (
            <SpanCard className="space-y-6 text-center py-8" data-testid="step-complete">
              <StatusChip status="success">{labels.readyBadgeLabel || 'Ready'}</StatusChip>
              <h2 className="text-2xl font-bold text-ink tracking-tight">{labels.stepCompleteTitle}</h2>
              <p className="text-base text-muted max-w-md mx-auto">{result?.cardUrl ? labels.completeMessage : labels.completeNoCardMessage}</p>

              {shareLink && (
                <div className="max-w-xs mx-auto space-y-3">
                  {qrImage ? (
                    <img src={qrImage} alt={labels.qrAlt} width={240} height={240} className="mx-auto rounded-control border border-line bg-surface" />
                  ) : null}
                  <p className="text-sm text-muted">{labels.cardLinkLabel}</p>
                  <p className="font-mono text-sm font-bold text-ink break-all" data-testid="complete-link">
                    {shareLink}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3">
                {whatsAppHref && (
                  <a
                    data-testid="share-whatsapp"
                    href={whatsAppHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-control bg-action text-on-action font-bold text-sm hover:bg-action-hover"
                  >
                    {labels.shareOnWhatsApp}
                  </a>
                )}
                <Button data-testid="btn-go-dashboard" variant={whatsAppHref ? 'secondary' : 'primary'} onClick={() => onFinish?.()}>
                  {labels.goToDashboard}
                </Button>
              </div>

              <p className="text-sm text-muted">
                {labels.timeToFirstCardLabel}: {elapsedSeconds}s
              </p>
            </SpanCard>
          )}
        </div>

        {currentStep !== 'complete' && (
          <div className="lg:col-span-5 flex flex-col items-center">
            <span className="text-sm font-bold text-muted mb-3">{labels.previewTitle}</span>

            <PhoneFramePreview width={300} height={520} className="shadow-lg">
              <div
                className="p-5 flex flex-col justify-between min-h-[140px] transition-colors duration-200 motion-reduce:transition-none"
                style={{ backgroundColor: formData.brandColours.primary, color: formData.brandColours.text }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm truncate max-w-[170px]">{previewName}</div>
                  {logoPreview ? (
                    <img src={logoPreview} alt="" className="w-8 h-8 object-contain rounded-control bg-surface" />
                  ) : (
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs"
                      style={{ backgroundColor: formData.brandColours.accent, color: DEFAULT_BRAND.darkInk }}
                      aria-hidden="true"
                    >
                      {formData.name ? formData.name.charAt(0).toUpperCase() : 'G'}
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <KeystoneTag label="Verified" className="text-[9px] px-1.5 py-0.5" />
                </div>
              </div>

              <SpanLine className="my-0 border-none" />

              <div className="p-5 space-y-4 flex-1 bg-page text-ink flex flex-col justify-between">
                <div>
                  <div className="text-lg font-bold tracking-tight">{formData.firstCardName || labels.firstMemberLabel || 'First member'}</div>
                  <div className="text-sm text-muted mt-0.5">{formData.firstCardRole || labels.cardholderRolePlaceholder}</div>
                  <div className="text-sm text-muted mt-1">{formData.city || labels.previewCityFallback || 'City, India'}</div>
                </div>

                <div
                  data-testid="live-card-preview"
                  className="p-3 rounded-control text-sm space-y-1.5"
                  style={{ backgroundColor: formData.brandColours.primary, color: formData.brandColours.text }}
                >
                  <div className="font-bold truncate">{previewName}</div>
                  <div className="opacity-90">{formData.firstCardName || labels.firstMemberLabel || 'First member'}</div>
                </div>
              </div>
            </PhoneFramePreview>
          </div>
        )}
      </div>
    </div>
  );
};
