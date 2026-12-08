import React, { useEffect, useState } from 'react';
import type {
  PlanDetails,
  SubscriptionResponse,
  InvoiceResponse,
  PlanTier,
} from '@onebridge/api-contracts';
import { apiClient } from '../../api-client';
import { RenewalWarningBanner } from './RenewalWarningBanner';
import { PlanComparisonModal } from './PlanComparisonModal';
import { SeatAdjustmentModal } from './SeatAdjustmentModal';
import { InvoicesTable } from './InvoicesTable';

export interface BillingFeatureProps {
  userRole?: string;
}

export function BillingFeature({ userRole = 'owner' }: BillingFeatureProps) {
  const [subscription, setSubscription] = useState<SubscriptionResponse | null>(null);
  const [plans, setPlans] = useState<PlanDetails[]>([]);
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [interval, setInterval] = useState<'monthly' | 'annual'>('annual');
  const [isPlanModalOpen, setIsPlanModalOpen] = useState<boolean>(false);
  const [isSeatModalOpen, setIsSeatModalOpen] = useState<boolean>(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      // `null` from the first call means "no subscription"; any failure is shown.
      const [sub, allPlans, allInvoices] = await Promise.all([
        apiClient.getCurrentSubscription(),
        apiClient.getBillingPlans(),
        apiClient.listInvoices(),
      ]);
      setSubscription(sub);
      setPlans(allPlans);
      setInvoices(allInvoices);
      if (sub?.billingInterval) {
        setInterval(sub.billingInterval);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load billing details');
      setSubscription(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRenew = () => {
    setIsPlanModalOpen(true);
  };

  const handleSelectPlan = async (planKey: string) => {
    try {
      const seats = subscription?.seats ?? (planKey === 'business' ? 10 : 5);
      const updated = await apiClient.createSubscription({
        plan: planKey as PlanTier,
        seats,
        billingInterval: interval,
      });
      setSubscription(updated);
      setIsPlanModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to upgrade plan');
    }
  };

  const handleUpdateSeats = async (newSeats: number) => {
    if (!subscription?.id) return;
    const res = await apiClient.updateSubscriptionSeats(subscription.id, newSeats);
    setSubscription(res);
    await loadData();
  };

  if (isLoading) {
    return (
      <div className="p-6 md:p-10 max-w-6xl mx-auto text-[#F5F5F7]">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-64 bg-[#252224] rounded" />
          <div className="h-48 bg-[#1c1917] rounded-xl border border-[#2d2a2e]" />
          <div className="h-64 bg-[#1c1917] rounded-xl border border-[#2d2a2e]" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 md:p-10 max-w-6xl mx-auto text-[#F5F5F7]">
        <div role="alert" className="p-4 rounded-lg bg-red-950/60 border border-red-800 text-red-200">
          <p className="font-semibold mb-1">Could not load your plan. Try again.</p>
          <p className="text-sm">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-3 min-h-[44px] px-4 py-2 rounded bg-red-800 hover:bg-red-700 text-white text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const currentPlanDetails = plans.find((p) => p.id === subscription?.plan);
  const pricePaise = interval === 'annual' ? currentPlanDetails?.priceAnnualPaise : currentPlanDetails?.priceMonthlyPaise;

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto text-[#F5F5F7] min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#2d2a2e] pb-6 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#FFFFFF] tracking-tight">
            Plans & Billing
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Manage your subscription, seat allocation, and download official GST tax invoices
          </p>
        </div>

        {/* Interval toggle */}
        <div className="flex items-center gap-2 bg-[#1c1917] border border-[#2d2a2e] rounded-lg p-1.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setInterval('monthly')}
            className={`min-h-[44px] px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              interval === 'monthly'
                ? 'bg-[#2d2a2e] text-[#FFFFFF] shadow'
                : 'text-[#9CA3AF] hover:text-[#FFFFFF]'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setInterval('annual')}
            className={`min-h-[44px] px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              interval === 'annual'
                ? 'bg-[#2d2a2e] text-[#FFFFFF] shadow'
                : 'text-[#9CA3AF] hover:text-[#FFFFFF]'
            }`}
          >
            <span>Annual</span>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-1.5 py-0.5 rounded-full font-bold">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {/* Renewal / Lapse Banner */}
      {subscription && (
        <RenewalWarningBanner
          status={subscription.status}
          gracePeriodEndsAt={subscription.gracePeriodEndsAt}
          onRenew={handleRenew}
        />
      )}

      {/* Current Plan Overview Card */}
      {!subscription ? (
        <div className="rounded-xl border border-[#2d2a2e] bg-[#1c1917] p-6 md:p-8 mb-8">
          <h2 className="text-xl font-bold text-[#FFFFFF]">No paid plan yet</h2>
          <p className="text-sm text-[#9CA3AF] mt-1">Choose a plan to add paid seats for your team.</p>
          {userRole === 'owner' || userRole === 'admin' ? (
            <button
              type="button"
              onClick={() => setIsPlanModalOpen(true)}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-lg bg-[#f37021] hover:bg-[#ff7a29] text-[#131213] font-semibold text-xs"
            >
              Choose a plan
            </button>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-[#2d2a2e] bg-[#1c1917] p-6 md:p-8 mb-8 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 pb-6 border-b border-[#2d2a2e]">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xs uppercase tracking-widest text-[#9CA3AF] font-bold">
                  Current Subscription
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-400 border border-emerald-800 uppercase tracking-wider">
                  {subscription.status}
                </span>
              </div>
              <h2 className="text-2xl font-extrabold text-[#FFFFFF] capitalize flex items-center gap-2">
                {currentPlanDetails?.name ?? subscription.plan} Plan
              </h2>
              <p className="text-sm text-[#9CA3AF] mt-1">
                {currentPlanDetails?.description}
              </p>
            </div>

            <div className="text-left md:text-right">
              {pricePaise !== undefined && (
                <div className="text-3xl font-extrabold text-[#FFFFFF] font-mono">
                  ₹{Math.round(pricePaise / 100)}
                  <span className="text-xs font-normal text-[#9CA3AF] font-sans">
                    /seat/month
                  </span>
                </div>
              )}
              <div className="text-xs text-[#9CA3AF] mt-1">
                Billing Interval: <span className="font-semibold text-[#FFFFFF] capitalize">{interval}</span>
              </div>
            </div>
          </div>

          {/* Seat Usage & Actions */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 pt-6">
            <div className="space-y-1">
              <span className="text-xs text-[#9CA3AF] uppercase font-bold tracking-wider">
                Seat Allocation
              </span>
              <div className="text-lg font-bold text-[#FFFFFF]">
                {subscription.seats} seats active
              </div>
              {currentPlanDetails?.limits?.seats !== undefined && (
                <div className="text-xs text-[#6B7280]">
                  Up to {currentPlanDetails.limits.seats} seats on this tier
                </div>
              )}
            </div>

            {userRole === 'owner' || userRole === 'admin' ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsSeatModalOpen(true)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-[#2d2a2e] bg-[#252224] hover:bg-[#2d2a2e] text-[#D1D5DB] font-semibold text-xs transition-colors"
                >
                  Add / Remove Seats
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(true)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#f37021] hover:bg-[#ff7a29] text-[#131213] font-semibold text-xs transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#f37021]"
                >
                  Change Plan
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* GST Invoices Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-[#FFFFFF]">
              GST Tax Invoices & Statements
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              All payments generate compliant GST invoices with CGST/SGST or IGST tax breakdowns
            </p>
          </div>
        </div>

        <InvoicesTable invoices={invoices} />
      </div>

      {/* Modals */}
      <PlanComparisonModal
        isOpen={isPlanModalOpen}
        currentPlan={subscription?.plan ?? ''}
        plans={plans}
        onClose={() => setIsPlanModalOpen(false)}
        onSelectPlan={handleSelectPlan}
      />

      {subscription && pricePaise !== undefined ? (
        <SeatAdjustmentModal
          isOpen={isSeatModalOpen}
          currentSeats={subscription.seats}
          plan={subscription.plan}
          interval={interval}
          pricePerSeatPaise={pricePaise}
          onClose={() => setIsSeatModalOpen(false)}
          onConfirm={handleUpdateSeats}
        />
      ) : null}
    </div>
  );
}
