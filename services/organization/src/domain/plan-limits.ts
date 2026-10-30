/**
 * Plan limits (N02, F17). Centralized in @onebridge/shared.
 * Re-exported here for domain ergonomics and backwards compatibility.
 */
import {
  type Plan,
  PLANS,
  PLAN_CONFIGS,
  isPlan,
  nextPlanFor,
} from '@onebridge/shared';

export type LimitKey =
  | 'seats'
  | 'branches'
  | 'posts_per_month'
  | 'catalogue_items'
  | 'inbox_users'
  | 'call_requests_per_month'
  | 'requirement_responses_per_month'
  | 'relationships';

export type { Plan };
export { PLANS, isPlan, nextPlanFor };

export const PLAN_LIMITS: Record<Plan, Record<LimitKey, number | null>> = {
  free: {
    seats: PLAN_CONFIGS.free.limits.seats,
    branches: PLAN_CONFIGS.free.limits.branches,
    posts_per_month: PLAN_CONFIGS.free.limits.posts_per_month,
    catalogue_items: PLAN_CONFIGS.free.limits.catalogue_items,
    inbox_users: PLAN_CONFIGS.free.limits.inbox_users,
    call_requests_per_month: PLAN_CONFIGS.free.limits.call_requests_per_month,
    requirement_responses_per_month: PLAN_CONFIGS.free.limits.requirement_responses_per_month,
    relationships: PLAN_CONFIGS.free.limits.relationships,
  },
  starter: {
    seats: PLAN_CONFIGS.starter.limits.seats,
    branches: PLAN_CONFIGS.starter.limits.branches,
    posts_per_month: PLAN_CONFIGS.starter.limits.posts_per_month,
    catalogue_items: PLAN_CONFIGS.starter.limits.catalogue_items,
    inbox_users: PLAN_CONFIGS.starter.limits.inbox_users,
    call_requests_per_month: PLAN_CONFIGS.starter.limits.call_requests_per_month,
    requirement_responses_per_month: PLAN_CONFIGS.starter.limits.requirement_responses_per_month,
    relationships: PLAN_CONFIGS.starter.limits.relationships,
  },
  business: {
    seats: PLAN_CONFIGS.business.limits.seats,
    branches: PLAN_CONFIGS.business.limits.branches,
    posts_per_month: PLAN_CONFIGS.business.limits.posts_per_month,
    catalogue_items: PLAN_CONFIGS.business.limits.catalogue_items,
    inbox_users: PLAN_CONFIGS.business.limits.inbox_users,
    call_requests_per_month: PLAN_CONFIGS.business.limits.call_requests_per_month,
    requirement_responses_per_month: PLAN_CONFIGS.business.limits.requirement_responses_per_month,
    relationships: PLAN_CONFIGS.business.limits.relationships,
  },
  enterprise: {
    seats: PLAN_CONFIGS.enterprise.limits.seats,
    branches: PLAN_CONFIGS.enterprise.limits.branches,
    posts_per_month: PLAN_CONFIGS.enterprise.limits.posts_per_month,
    catalogue_items: PLAN_CONFIGS.enterprise.limits.catalogue_items,
    inbox_users: PLAN_CONFIGS.enterprise.limits.inbox_users,
    call_requests_per_month: PLAN_CONFIGS.enterprise.limits.call_requests_per_month,
    requirement_responses_per_month: PLAN_CONFIGS.enterprise.limits.requirement_responses_per_month,
    relationships: PLAN_CONFIGS.enterprise.limits.relationships,
  },
};

export function limitFor(plan: string | undefined, key: LimitKey): number | null {
  return PLAN_LIMITS[isPlan(plan) ? plan : 'starter'][key];
}
