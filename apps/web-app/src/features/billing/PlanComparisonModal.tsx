import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import type { PlanDetails } from '@onebridge/api-contracts';

export interface PlanComparisonModalProps {
  isOpen: boolean;
  currentPlan: string;
  plans: PlanDetails[];
  onClose: () => void;
  onSelectPlan: (plan: string) => void;
}

export function PlanComparisonModal({
  isOpen,
  currentPlan,
  plans,
  onClose,
  onSelectPlan,
}: PlanComparisonModalProps) {
  const [interval, setInterval] = useState<'monthly' | 'annual'>('annual');

  if (!isOpen) return null;

  const formatPrice = (plan: PlanDetails) => {
    const paise =
      interval === 'annual' ? plan.priceAnnualPaise : plan.priceMonthlyPaise;
    return `₹${Math.round(paise / 100)}`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-comparison-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl rounded-xl border border-line bg-surface p-6 md:p-8 text-ink shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-6">
          <div>
            <h2 id="plan-comparison-title" className="text-xl md:text-2xl font-bold text-ink">
              Compare Plans & Feature Matrix
            </h2>
            <p className="text-sm text-muted mt-1">
              Choose the right tier for your organization's digital identity fleet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] rounded-lg text-muted hover:text-ink hover:bg-surface transition-colors flex items-center justify-center text-lg font-bold"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Interval toggle */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <span
            className={`text-sm font-medium ${
              interval === 'monthly' ? 'text-ink' : 'text-muted'
            }`}
          >
            Monthly
          </span>
          <button
            type="button"
            onClick={() => setInterval(interval === 'annual' ? 'monthly' : 'annual')}
            className="min-h-[44px] px-3 py-1 rounded-full bg-surface relative inline-flex items-center"
            aria-label="Toggle annual or monthly billing"
          >
            <span
              className={`w-5 h-5 rounded-full bg-action transition-transform duration-200 transform ${
                interval === 'annual' ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
          <span
            className={`text-sm font-medium flex items-center gap-2 ${
              interval === 'annual' ? 'text-ink' : 'text-muted'
            }`}
          >
            Annual
            <span className="text-xs bg-status-won-bg text-status-won-text border border-line-strong px-2 py-0.5 rounded-full font-bold">
              Save 20%
            </span>
          </span>
        </div>

        {/* Plan Cards Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {plans.map((p) => {
            const isCurrent = currentPlan === p.id;
            const isBusiness = p.id === 'business';

            return (
              <div
                key={p.id}
                className={`rounded-xl border p-6 flex flex-col justify-between transition-all ${
                  isBusiness
                    ? 'border-ink/60 bg-surface'
                    : 'border-line bg-surface'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-bold text-ink">{p.name}</h3>
                    {isCurrent && (
                      <span className="text-xs bg-selected text-muted border border-line px-2.5 py-0.5 rounded-full font-medium">
                        Current Plan
                      </span>
                    )}
                    {isBusiness && !isCurrent && (
                      <span className="text-xs bg-action/20 text-ink border border-ink/40 px-2 py-0.5 rounded-full font-bold">
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted mb-4 min-h-[32px]">
                    {p.description}
                  </p>

                  <div className="mb-6 pb-4 border-b border-line">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-ink">
                        {formatPrice(p)}
                      </span>
                      <span className="text-xs text-muted">
                        per card, per month
                      </span>
                    </div>
                    <span className="text-xs text-muted">
                      {interval === 'annual'
                        ? 'Billed annually in advance'
                        : 'Billed monthly'}
                    </span>
                  </div>

                  {/* Limits and feature list */}
                  <ul className="space-y-3 text-xs text-muted mb-6">
                    <li className="flex items-center gap-2">
                      <span className="text-status-won-text font-bold"><Check className="w-4 h-4" aria-hidden="true" /><span className="sr-only">Included</span></span>
                      <span>
                        Up to {p.limits.seats ? `${p.limits.seats} cards` : 'unlimited cards'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-status-won-text font-bold"><Check className="w-4 h-4" aria-hidden="true" /><span className="sr-only">Included</span></span>
                      <span>
                        {p.limits.branches
                          ? `${p.limits.branches} organization branches`
                          : 'Unlimited branches'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-status-won-text font-bold"><Check className="w-4 h-4" aria-hidden="true" /><span className="sr-only">Included</span></span>
                      <span>
                        {p.limits.catalogue_items
                          ? `${p.limits.catalogue_items} catalogue showcase items`
                          : 'Unlimited catalogue items'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-status-won-text font-bold"><Check className="w-4 h-4" aria-hidden="true" /><span className="sr-only">Included</span></span>
                      <span>
                        {p.limits.analytics_retention_days} days analytics retention
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className={p.limits.mandatory_mfa ? 'text-status-won-text font-bold' : 'text-muted'}>
                        {p.limits.mandatory_mfa ? <><Check className="w-4 h-4" aria-hidden="true" /><span className="sr-only">Included</span></> : <span aria-hidden="true">–</span>}
                      </span>
                      <span className={p.limits.mandatory_mfa ? 'font-semibold text-ink' : 'text-muted'}>
                        {p.limits.mandatory_mfa
                          ? 'Mandatory MFA (Strict Corporate Security)'
                          : 'Optional MFA for members'}
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-4">
                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full min-h-[44px] rounded-lg border border-line bg-surface text-muted font-semibold text-sm cursor-not-allowed"
                    >
                      Current Plan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectPlan(p.id)}
                      className="w-full min-h-[44px] rounded-lg bg-action hover:bg-action-hover text-on-action font-semibold text-sm transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-action"
                    >
                      {`Upgrade to ${p.name}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
