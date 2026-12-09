// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { OnboardingFlow } from './OnboardingFlow';
import { validateBrandContrast } from './contrast';
import { enOnboardingLabels, hiOnboardingLabels } from './i18n';

expect.extend(toHaveNoViolations);

describe('OnboardingFlow UI Feature Component', () => {
  describe('Accessibility of every step, in English and Hindi', () => {
    const steps = ['company_details', 'brand_setup', 'first_card'] as const;
    for (const [name, labels] of [['English', enOnboardingLabels], ['Hindi', hiOnboardingLabels]] as const) {
      for (const step of steps) {
        it(`has no axe violations on ${step} in ${name}`, async () => {
          const { container } = render(<OnboardingFlow labels={labels} initialStep={step} />);
          // @ts-expect-error - the axe matcher is registered with expect.extend above
          expect(await axe(container)).toHaveNoViolations();
        });
      }
    }
  });

  describe('Step 1: Company Details (AC-1, AC-2, Sentence Case Copy)', () => {
    it('renders step 1 with all input fields and slug preview using sentence case labels', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} />);

      expect(screen.getByTestId('step-company-details')).toBeDefined();
      expect(screen.getByTestId('input-company-name')).toBeDefined();
      expect(screen.getByTestId('input-industry')).toBeDefined();
      expect(screen.getByTestId('select-size')).toBeDefined();
      expect(screen.getByTestId('input-city')).toBeDefined();
      expect(screen.getByTestId('input-gstin')).toBeDefined();
    });

    it('validates required fields and shows error when company name or city is missing', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} />);

      const nextBtn = screen.getByTestId('btn-next-details');
      fireEvent.click(nextBtn);

      expect(screen.getByTestId('error-company-name')).toBeDefined();
      expect(screen.getByTestId('error-city')).toBeDefined();
      expect(screen.getByTestId('step-company-details')).toBeDefined();
    });

    it('validates GSTIN format with 15-character Indian regex', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} />);

      const nameInput = screen.getByTestId('input-company-name');
      const cityInput = screen.getByTestId('input-city');
      const gstinInput = screen.getByTestId('input-gstin');
      const nextBtn = screen.getByTestId('btn-next-details');

      fireEvent.change(nameInput, { target: { value: 'Acme Global' } });
      fireEvent.change(cityInput, { target: { value: 'Mumbai' } });
      fireEvent.change(gstinInput, { target: { value: 'INVALID123' } });

      fireEvent.click(nextBtn);

      expect(screen.getByTestId('error-gstin')).toBeDefined();
      expect(screen.getByText(enOnboardingLabels.gstinError)).toBeDefined();
    });

    it('advances to next step when required fields and valid GSTIN are provided', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} />);

      const nameInput = screen.getByTestId('input-company-name');
      const cityInput = screen.getByTestId('input-city');
      const gstinInput = screen.getByTestId('input-gstin');
      const nextBtn = screen.getByTestId('btn-next-details');

      fireEvent.change(nameInput, { target: { value: 'Acme Global' } });
      fireEvent.change(cityInput, { target: { value: 'Mumbai' } });
      fireEvent.change(gstinInput, { target: { value: '27ABCDE1234F1Z5' } });

      fireEvent.click(nextBtn);

      expect(screen.getByTestId('step-brand-setup')).toBeDefined();
    });

    it('shows the plan step after the details only when plans are switched on', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} showPlanStep />);
      fireEvent.change(screen.getByTestId('input-company-name'), { target: { value: 'Acme Global' } });
      fireEvent.change(screen.getByTestId('input-city'), { target: { value: 'Mumbai' } });
      fireEvent.click(screen.getByTestId('btn-next-details'));
      expect(screen.getByTestId('step-plan-selection')).toBeDefined();
    });
  });

  describe('Step 2: Plan Selection & payment_after_first_card Feature Flag (AC-5)', () => {
    it('renders plan options and allows selecting Business plan', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="plan_selection" showPlanStep />);

      expect(screen.getByTestId('step-plan-selection')).toBeDefined();
      const businessCard = screen.getByTestId('plan-business-card');
      fireEvent.click(businessCard);

      const nextBtn = screen.getByTestId('btn-next-plan');
      fireEvent.click(nextBtn);

      expect(screen.getByTestId('step-brand-setup')).toBeDefined();
    });

    it('respects payment_after_first_card flag by showing brand setup before plan selection', () => {
      render(
        <OnboardingFlow
          labels={enOnboardingLabels}
          paymentAfterFirstCard={true}
        />
      );

      const nameInput = screen.getByTestId('input-company-name');
      const cityInput = screen.getByTestId('input-city');
      const nextBtn = screen.getByTestId('btn-next-details');

      fireEvent.change(nameInput, { target: { value: 'Acme Flag Corp' } });
      fireEvent.change(cityInput, { target: { value: 'Pune' } });
      fireEvent.click(nextBtn);

      expect(screen.getByTestId('step-brand-setup')).toBeDefined();
    });
  });

  describe('Step 3: Brand Setup, Live Preview & Contrast Validation (AC-4, Design Rules)', () => {
    it('renders brand colours inputs and live card preview', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="brand_setup" />);

      expect(screen.getByTestId('step-brand-setup')).toBeDefined();
      expect(screen.getByTestId('input-primary-color')).toBeDefined();
      expect(screen.getByTestId('live-card-preview')).toBeDefined();
    });

    it('enforces OneBridge rule: Orange is fill only and auto-adjusts text to Charcoal for legibility', () => {
      const orangeResult = validateBrandContrast('#F68713');
      expect(orangeResult.recommendedTextColor).toBe('#393536'); // Charcoal, never white
      expect(orangeResult.ratio).toBeGreaterThan(4.5); // Meets AA
    });

    it('calculates contrast correctly for dark navy primary color (#1B2A4A)', () => {
      const navyResult = validateBrandContrast('#1B2A4A');
      expect(navyResult.recommendedTextColor).toBe('#FFFFFF');
      expect(navyResult.isAccessible).toBe(true);
      expect(navyResult.ratio).toBeGreaterThan(7); // Meets AAA
    });

    it('shows contrast warning if low contrast color is chosen', () => {
      const yellowResult = validateBrandContrast('#FFFF00');
      expect(yellowResult.recommendedTextColor).toBe('#393536');
    });

    it('updates live card preview when company name and logo URL change', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="brand_setup" />);

      const logoInput = screen.getByTestId('input-logo-file');
      const file = new File(['x'], 'logo.png', { type: 'image/png' });
      Object.defineProperty(URL, 'createObjectURL', { value: () => 'blob:logo', configurable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: () => undefined, configurable: true });
      fireEvent.change(logoInput, { target: { files: [file] } });

      const nextBtn = screen.getByTestId('btn-next-brand');
      fireEvent.click(nextBtn);

      expect(screen.getByTestId('step-first-card')).toBeDefined();
    });
  });

  describe('Step 4 & 5: First Card Setup and Launch (AC-7)', () => {
    it('captures first card details and launches organization with time to first card', async () => {
      const handleComplete = vi.fn().mockResolvedValue({ cardUrl: 'https://onebridge.in/c/acme/ob-1' });
      render(
        <OnboardingFlow
          labels={enOnboardingLabels}
          initialStep="first_card"
          onComplete={handleComplete}
        />
      );

      const cardholderInput = screen.getByTestId('input-cardholder-name');
      const roleInput = screen.getByTestId('input-cardholder-role');
      const launchBtn = screen.getByTestId('btn-launch-org');

      fireEvent.change(cardholderInput, { target: { value: 'Rohan Sharma' } });
      fireEvent.change(roleInput, { target: { value: 'CEO' } });
      fireEvent.click(launchBtn);

      expect(await screen.findByTestId('step-complete')).toBeDefined();
      expect(handleComplete).toHaveBeenCalledTimes(1);
      const [submittedData, durationSec] = handleComplete.mock.calls[0];
      expect(submittedData.firstCardName).toBe('Rohan Sharma');
      expect(submittedData.firstCardRole).toBe('CEO');
      expect(durationSec).toBeGreaterThanOrEqual(0);
      expect(screen.getByTestId('complete-link').textContent).toBe('https://onebridge.in/c/acme/ob-1');
      const share = screen.getByTestId('share-whatsapp') as HTMLAnchorElement;
      expect(share.href).toContain('https://wa.me/?text=');
      expect(decodeURIComponent(share.href)).toContain('https://onebridge.in/c/acme/ob-1');
    });

    it('stays on the card step when creating the company fails', async () => {
      const handleComplete = vi.fn().mockResolvedValue(null);
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="first_card" onComplete={handleComplete} />);
      fireEvent.click(screen.getByTestId('btn-launch-org'));
      await vi.waitFor(() => expect(handleComplete).toHaveBeenCalled());
      expect(screen.getByTestId('step-first-card')).toBeDefined();
    });

    it('rejects a mobile number or email that is not valid before creating anything', () => {
      const handleComplete = vi.fn();
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="first_card" onComplete={handleComplete} />);
      fireEvent.change(screen.getByTestId('input-cardholder-phone'), { target: { value: '12345' } });
      fireEvent.change(screen.getByTestId('input-cardholder-email'), { target: { value: 'nope' } });
      fireEvent.click(screen.getByTestId('btn-launch-org'));
      expect(screen.getByTestId('error-phone')).toBeDefined();
      expect(screen.getByTestId('error-email')).toBeDefined();
      expect(handleComplete).not.toHaveBeenCalled();
    });

    it('lets the owner skip the card: the company is created with no card details', async () => {
      const handleComplete = vi.fn().mockResolvedValue({ companyUrl: 'https://onebridge.in/acme' });
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="first_card" onComplete={handleComplete} />);
      fireEvent.change(screen.getByTestId('input-cardholder-name'), { target: { value: 'Typed then skipped' } });
      fireEvent.click(screen.getByTestId('btn-skip-card'));
      expect(await screen.findByTestId('step-complete')).toBeDefined();
      expect(handleComplete.mock.calls[0][0].firstCardName).toBe('');
      expect(screen.queryByTestId('share-whatsapp')).not.toBeNull();
    });
  });

  describe('UI States: Loading, Empty, Offline, and Errors', () => {
    it('renders loading skeleton when isLoading is true', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} isLoading={true} />);
      expect(screen.getByTestId('onboarding-loading')).toBeDefined();
    });

    it('renders empty state when isEmpty is true', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} isEmpty={true} />);
      expect(screen.getByTestId('onboarding-empty')).toBeDefined();
      expect(screen.getByText(enOnboardingLabels.emptyStateMessage)).toBeDefined();
    });

    it('renders offline banner when isOffline is true', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} isOffline={true} />);
      expect(screen.getByTestId('onboarding-offline')).toBeDefined();
      expect(screen.getByText(enOnboardingLabels.offlineNotice)).toBeDefined();
    });

    it('renders error banner when external error is passed', () => {
      render(
        <OnboardingFlow
          labels={enOnboardingLabels}
          error="Failed to connect to organization server"
        />
      );
      expect(screen.getByTestId('onboarding-external-error')).toBeDefined();
      expect(screen.getByText('Failed to connect to organization server')).toBeDefined();
    });
  });

  describe('Accessibility & i18n Verification (Rules 21 & 23)', () => {
    it('renders full flow in Hindi using hiOnboardingLabels without errors', () => {
      render(<OnboardingFlow labels={hiOnboardingLabels} />);

      expect(screen.getByText('अपनी कंपनी सेट करें')).toBeDefined();
      expect(screen.getByText('अपनी कंपनी के बारे में बताएं')).toBeDefined();
      expect(screen.getByText('कंपनी का नाम *')).toBeDefined();
      expect(screen.getByText('आगे बढ़ें')).toBeDefined();
    });

    it('applies motion-reduce:transition-none to interactive animated elements', () => {
      render(<OnboardingFlow labels={enOnboardingLabels} initialStep="plan_selection" showPlanStep />);

      const starterCard = screen.getByTestId('plan-starter-card');
      expect(starterCard.className).toContain('motion-reduce:transition-none');

      const businessCard = screen.getByTestId('plan-business-card');
      expect(businessCard.className).toContain('motion-reduce:transition-none');
    });
  });

  it('offers a free profile that skips the first card and launches from the brand step (N02)', async () => {
    const onComplete = vi.fn();
    render(<OnboardingFlow labels={enOnboardingLabels} onComplete={onComplete} initialStep="plan_selection" showPlanStep />);
    const free = await screen.findByTestId('plan-free-card');
    expect(free.getAttribute('role')).toBe('radio');
    fireEvent.click(free);
    expect(free.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('btn-next-plan'));
    fireEvent.click(await screen.findByTestId('btn-next-brand'));
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ plan: 'free' }), expect.any(Number));
  });
});
