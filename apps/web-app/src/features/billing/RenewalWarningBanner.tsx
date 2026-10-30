import React from 'react';

export interface RenewalWarningBannerProps {
  status: string;
  gracePeriodEndsAt?: string;
  onRenew: () => void;
}

export function RenewalWarningBanner({
  status,
  gracePeriodEndsAt,
  onRenew,
}: RenewalWarningBannerProps) {
  if (
    !['past_due', 'grace_period', 'lapsed_grace_ended', 'lapsed_redirect'].includes(
      status
    )
  ) {
    return null;
  }

  let title = 'Payment Notice';
  let message = 'Your subscription requires attention.';

  if (status === 'grace_period') {
    title = 'Payment Grace Period Active';
    const dateFormatted = gracePeriodEndsAt
      ? ` ending on ${new Date(gracePeriodEndsAt).toLocaleDateString('en-IN')}`
      : '';
    message = `Payment failed. Your subscription is in a 7-day grace period${dateFormatted}. Please renew now to avoid service interruption.`;
  } else if (status === 'lapsed_grace_ended') {
    title = 'Grace Period Ended — Limited Mode';
    message =
      'Your grace period has ended. Digital business cards remain active for visitor taps until day 30. Renew now to restore full access.';
  } else if (status === 'lapsed_redirect') {
    title = 'Subscription Lapsed';
    message =
      'Subscription lapsed. Digital cards are temporarily redirecting to company profile. Your Business ID and all data are permanently preserved. Renew now to restore all digital business cards immediately.';
  } else if (status === 'past_due') {
    title = 'Payment Past Due';
    message =
      'Your subscription payment is past due. Please update your payment method to keep your digital business cards active.';
  }

  return (
    <div
      role="alert"
      className="mb-6 rounded-lg border border-[#A04E08] bg-[#1c1917] p-4 text-[#F5F5F7] shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#A04E08]/20 text-[#A04E08] font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          !
        </span>
        <div>
          <h4 className="font-semibold text-[#FFFFFF] text-base mb-1">{title}</h4>
          <p className="text-sm text-[#D1D5DB] leading-relaxed">{message}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRenew}
        className="min-h-[44px] min-w-[120px] px-4 py-2 rounded-md bg-[#f37021] hover:bg-[#ff7a29] text-[#131213] font-semibold text-sm transition-colors duration-150 self-start md:self-auto shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#f37021] focus:ring-offset-2 focus:ring-offset-[#131213]"
      >
        Renew Now
      </button>
    </div>
  );
}
