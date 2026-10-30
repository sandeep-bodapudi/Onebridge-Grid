/**
 * Plan tiers and feature limits (F17, PRD v1.1 section 10, P1-BILL-01).
 * Central single-source-of-truth for all service modules in OneBridge Grid.
 */

export type Plan = 'free' | 'starter' | 'business' | 'enterprise';

export const PLANS: Plan[] = ['free', 'starter', 'business', 'enterprise'];

export type LimitKey =
  | 'seats'
  | 'branches'
  | 'posts_per_month'
  | 'catalogue_items'
  | 'inbox_users'
  | 'call_requests_per_month'
  | 'requirement_responses_per_month'
  | 'relationships'
  | 'analytics_retention_days'
  | 'audit_retention_days'
  | 'mfa_enforced'
  | 'custom_templates_allowed';

export interface PlanLimits {
  seats: number | null;
  branches: number | null;
  posts_per_month: number | null;
  catalogue_items: number | null;
  inbox_users: number | null;
  call_requests_per_month: number | null;
  requirement_responses_per_month: number | null;
  relationships: number | null;
  analytics_retention_days: number | null;
  audit_retention_days: number | null;
  mfa_enforced: boolean;
  custom_templates_allowed: boolean;
}

export interface PlanPricing {
  monthlyPaisePerSeat: number;
  annualMonthlyPaisePerSeat: number;
  minSeats: number;
  maxSeats: number | null;
}

export interface PlanConfig {
  plan: Plan;
  name: string;
  description: string;
  limits: PlanLimits;
  pricing: PlanPricing;
}

export const PLAN_CONFIGS: Record<Plan, PlanConfig> = {
  free: {
    plan: 'free',
    name: 'Free',
    description: 'Basic digital business card for individuals',
    limits: {
      seats: 0,
      branches: 1,
      posts_per_month: 2,
      catalogue_items: 10,
      inbox_users: 1,
      call_requests_per_month: 5,
      requirement_responses_per_month: 3,
      relationships: 0,
      analytics_retention_days: 7,
      audit_retention_days: 7,
      mfa_enforced: false,
      custom_templates_allowed: false,
    },
    pricing: {
      monthlyPaisePerSeat: 0,
      annualMonthlyPaisePerSeat: 0,
      minSeats: 0,
      maxSeats: 0,
    },
  },
  starter: {
    plan: 'starter',
    name: 'Starter',
    description: 'Growing teams and small businesses',
    limits: {
      seats: 25,
      branches: 1,
      posts_per_month: null,
      catalogue_items: 50,
      inbox_users: null,
      call_requests_per_month: null,
      requirement_responses_per_month: 20,
      relationships: 10,
      analytics_retention_days: 90,
      audit_retention_days: 90,
      mfa_enforced: false,
      custom_templates_allowed: false,
    },
    pricing: {
      monthlyPaisePerSeat: 19900, // ₹199 / seat / mo
      annualMonthlyPaisePerSeat: 15900, // ₹159 / seat / mo (billed annually)
      minSeats: 1,
      maxSeats: 25,
    },
  },
  business: {
    plan: 'business',
    name: 'Business',
    description: 'Medium to large enterprises with advanced branding and branches',
    limits: {
      seats: 1000,
      branches: null,
      posts_per_month: null,
      catalogue_items: null,
      inbox_users: null,
      call_requests_per_month: null,
      requirement_responses_per_month: 100,
      relationships: null,
      analytics_retention_days: 365,
      audit_retention_days: 365,
      mfa_enforced: true, // Mandatory MFA for Owner and Admin on Business
      custom_templates_allowed: true,
    },
    pricing: {
      monthlyPaisePerSeat: 34900, // ₹349 / seat / mo
      annualMonthlyPaisePerSeat: 27900, // ₹279 / seat / mo (billed annually)
      minSeats: 10,
      maxSeats: 1000,
    },
  },
  enterprise: {
    plan: 'enterprise',
    name: 'Enterprise',
    description: 'Custom identity architecture, dedicated compliance and volume',
    limits: {
      seats: null,
      branches: null,
      posts_per_month: null,
      catalogue_items: null,
      inbox_users: null,
      call_requests_per_month: null,
      requirement_responses_per_month: null,
      relationships: null,
      analytics_retention_days: null,
      audit_retention_days: null,
      mfa_enforced: true,
      custom_templates_allowed: true,
    },
    pricing: {
      monthlyPaisePerSeat: 45000, // Starting estimate ₹450 / seat / mo
      annualMonthlyPaisePerSeat: 36000,
      minSeats: 100,
      maxSeats: null,
    },
  },
};

export function isPlan(value: unknown): value is Plan {
  return typeof value === 'string' && (PLANS as string[]).includes(value);
}

export function getPlanConfig(plan: Plan | string | undefined): PlanConfig {
  return PLAN_CONFIGS[isPlan(plan) ? plan : 'starter'];
}

export function getPlanLimits(plan: Plan | string | undefined): PlanLimits {
  return getPlanConfig(plan).limits;
}

export function getPlanPricing(plan: Plan | string | undefined): PlanPricing {
  return getPlanConfig(plan).pricing;
}

/**
 * Backwards compatibility helper for organization and existing services.
 */
export function limitFor(plan: string | undefined, key: LimitKey): number | boolean | null {
  return getPlanLimits(plan)[key];
}

/**
 * Which plan removes a limit, for "upgrade to" messages.
 */
export function nextPlanFor(plan: string | undefined): string {
  return plan === 'free' ? 'Starter' : 'Business';
}

export interface ProrationParams {
  currentSeats: number;
  newSeats: number;
  pricePerSeatPaise: number;
  daysRemaining: number;
  daysInCycle: number;
}

export interface ProrationResult {
  additionalSeats: number;
  chargePaise: number;
  refundPaise: number;
  netAmountPaise: number;
}

/**
 * Calculates exact proration for seat additions or removals mid-cycle.
 * All amounts are calculated in integer paise to avoid rounding drift.
 */
export function calculateProration({
  currentSeats,
  newSeats,
  pricePerSeatPaise,
  daysRemaining,
  daysInCycle,
}: ProrationParams): ProrationResult {
  const additionalSeats = newSeats - currentSeats;

  if (additionalSeats === 0 || daysRemaining <= 0 || daysInCycle <= 0) {
    return {
      additionalSeats,
      chargePaise: 0,
      refundPaise: 0,
      netAmountPaise: 0,
    };
  }

  if (additionalSeats > 0) {
    const chargePaise = Math.round(
      (additionalSeats * pricePerSeatPaise * daysRemaining) / daysInCycle
    );
    return {
      additionalSeats,
      chargePaise,
      refundPaise: 0,
      netAmountPaise: chargePaise,
    };
  }

  // Seat reduction
  const removedSeats = Math.abs(additionalSeats);
  const refundPaise = Math.round(
    (removedSeats * pricePerSeatPaise * daysRemaining) / daysInCycle
  );
  return {
    additionalSeats,
    chargePaise: 0,
    refundPaise,
    netAmountPaise: -refundPaise,
  };
}
