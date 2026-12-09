// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { BillingFeature } from './BillingFeature';
import { RenewalWarningBanner } from './RenewalWarningBanner';
import { PlanComparisonModal } from './PlanComparisonModal';
import { SeatAdjustmentModal } from './SeatAdjustmentModal';
import { InvoicesTable } from './InvoicesTable';
import { apiClient } from '../../api-client';

describe('Milestone 4: Billing Dashboard & Checkout UI', () => {
  const mockSubscription = {
    id: 'sub_01JD_TEST_001',
    tenantId: 'tenant_123',
    plan: 'starter' as const,
    status: 'active' as const,
    seats: 5,
    billingInterval: 'annual' as const,
    currentPeriodStart: '2026-10-01T00:00:00.000Z',
    currentPeriodEnd: '2027-10-01T00:00:00.000Z',
    cancelAtPeriodEnd: false,
    razorpaySubscriptionId: 'sub_rzp_123',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  };

  const mockPlans = [
    {
      id: 'starter' as const,
      name: 'Starter',
      description: 'Perfect for small teams and growing businesses',
      priceMonthlyPaise: 19900,
      priceAnnualPaise: 15900,
      minSeats: 1,
      maxSeats: 25,
      limits: {
        seats: 25,
        branches: 2,
        catalogue_items: 20,
        analytics_retention_days: 90,
        mandatory_mfa: false,
      },
    },
    {
      id: 'business' as const,
      name: 'Business',
      description: 'Comprehensive identity platform for larger organizations',
      priceMonthlyPaise: 49900,
      priceAnnualPaise: 39900,
      minSeats: 10,
      maxSeats: 1000,
      limits: {
        seats: 1000,
        branches: null,
        catalogue_items: null,
        analytics_retention_days: 365,
        mandatory_mfa: true,
      },
    },
  ];

  const mockInvoices = [
    {
      id: 'inv_01JD_001',
      tenantId: 'tenant_123',
      invoiceNumber: 'OB-2627-00001',
      subscriptionId: 'sub_01JD_TEST_001',
      status: 'paid' as const,
      customerName: 'Acme Technologies Pvt Ltd',
      customerGstin: '27AABCU9603R1ZM',
      customerAddress: 'Pune, Maharashtra',
      taxType: 'cgst_sgst' as const,
      cgstRate: 9,
      cgstAmountPaise: 8586,
      sgstRate: 9,
      sgstAmountPaise: 8586,
      subtotalPaise: 95400,
      totalTaxPaise: 17172,
      totalAmountPaise: 112572,
      financialYear: '2026-2027',
      issuedAt: '2026-10-01T10:00:00.000Z',
      paidAt: '2026-10-01T10:05:00.000Z',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(apiClient, 'getCurrentSubscription').mockResolvedValue(mockSubscription);
    vi.spyOn(apiClient, 'getBillingPlans').mockResolvedValue(mockPlans);
    vi.spyOn(apiClient, 'listInvoices').mockResolvedValue(mockInvoices);
  });

  describe('BillingFeature main dashboard', () => {
    it('renders current plan badge, active seats count, and billing interval', async () => {
      render(<BillingFeature userRole="owner" />);

      await waitFor(() => {
        expect(screen.getByText(/Starter Plan/i)).toBeTruthy();
      });

      expect(screen.getByText(/5 cards in use/i)).toBeTruthy();
      expect(screen.getAllByText(/Annual/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/OB-2627-00001/i)).toBeTruthy();
    });

    it('toggles billing frequency between monthly and annual displaying 20% savings badge', async () => {
      render(<BillingFeature userRole="owner" />);

      await waitFor(() => {
        expect(screen.getByText(/Save 20%/i)).toBeTruthy();
      });

      const monthlyToggle = screen.getByRole('button', { name: /Monthly/i });
      fireEvent.click(monthlyToggle);

      // In monthly mode, monthly price should be highlighted
      expect(screen.getByText(/₹199/i)).toBeTruthy();
    });
  });

  describe('RenewalWarningBanner', () => {
    it('displays 7-day grace warning for grace_period subscription', () => {
      render(
        <RenewalWarningBanner
          status="grace_period"
          gracePeriodEndsAt="2026-10-08T00:00:00.000Z"
          onRenew={vi.fn()}
        />
      );

      expect(screen.getByRole('heading', { name: /Grace Period Active/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Renew Now/i })).toBeTruthy();
    });

    it('displays 30-day degradation notice for lapsed_grace_ended', () => {
      render(
        <RenewalWarningBanner
          status="lapsed_grace_ended"
          onRenew={vi.fn()}
        />
      );

      expect(screen.getByText(/grace period has ended/i)).toBeTruthy();
      expect(screen.getByText(/remain active for visitor taps/i)).toBeTruthy();
    });

    it('displays full profile redirect warning for lapsed_redirect', () => {
      render(
        <RenewalWarningBanner
          status="lapsed_redirect"
          onRenew={vi.fn()}
        />
      );

      expect(screen.getByText(/redirecting to company profile/i)).toBeTruthy();
    });

    it('renders nothing when subscription status is active', () => {
      const { container } = render(
        <RenewalWarningBanner status="active" onRenew={vi.fn()} />
      );
      expect(container.firstChild).toBeNull();
    });
  });

  describe('PlanComparisonModal', () => {
    it('displays plans comparison with limits and feature matrices', () => {
      const onSelectPlan = vi.fn();
      render(
        <PlanComparisonModal
          isOpen={true}
          currentPlan="starter"
          plans={mockPlans}
          onClose={vi.fn()}
          onSelectPlan={onSelectPlan}
        />
      );

      expect(screen.getByText('Business')).toBeTruthy();
      expect(screen.getByText(/Up to 1000 cards/i)).toBeTruthy();
      expect(screen.getByText(/Mandatory MFA/i)).toBeTruthy();

      const upgradeBtn = screen.getByRole('button', { name: /Upgrade to Business/i });
      fireEvent.click(upgradeBtn);
      expect(onSelectPlan).toHaveBeenCalledWith('business');
    });
  });

  describe('SeatAdjustmentModal', () => {
    it('allows seat adjustment and previews live proration in integer paise', async () => {
      const onUpdateSeats = vi.fn().mockResolvedValue(undefined);
      render(
        <SeatAdjustmentModal
          isOpen={true}
          currentSeats={5}
          plan="starter"
          interval="annual"
          pricePerSeatPaise={15900}
          onClose={vi.fn()}
          onConfirm={onUpdateSeats}
        />
      );

      expect(screen.getByText(/Current total: 5/i)).toBeTruthy();

      const incrementBtn = screen.getByRole('button', { name: /One more card/i });
      fireEvent.click(incrementBtn);

      expect(screen.getByText(/New total: 6/i)).toBeTruthy();

      const confirmBtn = screen.getByRole('button', { name: /Confirm Changes/i });
      await act(async () => {
        fireEvent.click(confirmBtn);
      });

      expect(onUpdateSeats).toHaveBeenCalledWith(6);
    });

    it('warns about over-limit seats becoming read-only upon reduction below allocated seats', () => {
      render(
        <SeatAdjustmentModal
          isOpen={true}
          currentSeats={5}
          allocatedSeats={5}
          plan="starter"
          interval="annual"
          pricePerSeatPaise={15900}
          onClose={vi.fn()}
          onConfirm={vi.fn()}
        />
      );

      const decrementBtn = screen.getByRole('button', { name: /One fewer card/i });
      fireEvent.click(decrementBtn);

      expect(screen.getByText(/stop being editable/i)).toBeTruthy();
    });
  });

  describe('InvoicesTable', () => {
    it('renders invoice details, GST breakdown, and PDF download action', () => {
      render(<InvoicesTable invoices={mockInvoices} />);

      expect(screen.getByText('OB-2627-00001')).toBeTruthy();
      expect(screen.getByText(/₹1,125.72/i)).toBeTruthy();
      expect(screen.getByText(/CGST 9% \+ SGST 9%/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Download PDF/i })).toBeTruthy();
    });

    it('renders empty state when no invoices exist', () => {
      render(<InvoicesTable invoices={[]} />);
      expect(screen.getByText(/No invoices generated yet/i)).toBeTruthy();
    });
  });
});

describe('Billing never invents a subscription', () => {
  it('shows the error when the payments service cannot be reached', async () => {
    vi.spyOn(apiClient, 'getCurrentSubscription').mockRejectedValue(new Error('Failed to fetch'));
    vi.spyOn(apiClient, 'getBillingPlans').mockResolvedValue([]);
    vi.spyOn(apiClient, 'listInvoices').mockResolvedValue([]);
    render(<BillingFeature />);

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not load your plan. Try again.'));
    expect(screen.queryByText(/Starter|Active|Current Subscription/i)).toBeNull();
  });

  it('says there is no paid plan when there is none', async () => {
    vi.spyOn(apiClient, 'getCurrentSubscription').mockResolvedValue(null);
    vi.spyOn(apiClient, 'getBillingPlans').mockResolvedValue([]);
    vi.spyOn(apiClient, 'listInvoices').mockResolvedValue([]);
    render(<BillingFeature />);

    await waitFor(() => expect(screen.getByText('No paid plan yet')).toBeDefined());
    expect(screen.queryByText(/cards in use|Current Subscription/i)).toBeNull();
  });
});
