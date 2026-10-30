import { describe, it, expect } from 'vitest';
import {
  PLANS,
  PLAN_CONFIGS,
  getPlanLimits,
  getPlanPricing,
  calculateProration,
  isPlan,
  limitFor,
  nextPlanFor,
  type Plan,
  type LimitKey,
} from '../src/limits/plans.js';

describe('PlanLimits Configuration (F17)', () => {
  it('defines all valid plan tiers', () => {
    expect(PLANS).toEqual(['free', 'starter', 'business', 'enterprise']);
    expect(isPlan('starter')).toBe(true);
    expect(isPlan('business')).toBe(true);
    expect(isPlan('invalid')).toBe(false);
  });

  it('provides exact feature limits for Free tier', () => {
    const limits = getPlanLimits('free');
    expect(limits.seats).toBe(0);
    expect(limits.branches).toBe(1);
    expect(limits.catalogue_items).toBe(10);
    expect(limits.posts_per_month).toBe(2);
    expect(limits.inbox_users).toBe(1);
    expect(limits.call_requests_per_month).toBe(5);
    expect(limits.requirement_responses_per_month).toBe(3);
    expect(limits.relationships).toBe(0);
    expect(limits.analytics_retention_days).toBe(7);
    expect(limits.audit_retention_days).toBe(7);
    expect(limits.mfa_enforced).toBe(false);
  });

  it('provides exact feature limits for Starter tier (1-25 seats, ₹199/mo)', () => {
    const limits = getPlanLimits('starter');
    expect(limits.seats).toBe(25);
    expect(limits.branches).toBe(1);
    expect(limits.catalogue_items).toBe(50);
    expect(limits.posts_per_month).toBeNull();
    expect(limits.inbox_users).toBeNull();
    expect(limits.call_requests_per_month).toBeNull();
    expect(limits.requirement_responses_per_month).toBe(20);
    expect(limits.relationships).toBe(10);
    expect(limits.analytics_retention_days).toBe(90);
    expect(limits.audit_retention_days).toBe(90);
    expect(limits.mfa_enforced).toBe(false);
  });

  it('provides exact feature limits for Business tier (10-1000 seats, ₹349/mo, mandatory MFA)', () => {
    const limits = getPlanLimits('business');
    expect(limits.seats).toBe(1000);
    expect(limits.branches).toBeNull();
    expect(limits.catalogue_items).toBeNull();
    expect(limits.posts_per_month).toBeNull();
    expect(limits.inbox_users).toBeNull();
    expect(limits.call_requests_per_month).toBeNull();
    expect(limits.requirement_responses_per_month).toBe(100);
    expect(limits.relationships).toBeNull();
    expect(limits.analytics_retention_days).toBe(365);
    expect(limits.audit_retention_days).toBe(365);
    expect(limits.mfa_enforced).toBe(true);
  });

  it('provides exact feature limits for Enterprise tier', () => {
    const limits = getPlanLimits('enterprise');
    expect(limits.seats).toBeNull();
    expect(limits.branches).toBeNull();
    expect(limits.catalogue_items).toBeNull();
    expect(limits.relationships).toBeNull();
    expect(limits.mfa_enforced).toBe(true);
  });

  it('defines pricing in integer paise', () => {
    const starterPricing = getPlanPricing('starter');
    expect(starterPricing.monthlyPaisePerSeat).toBe(19900); // ₹199
    expect(starterPricing.annualMonthlyPaisePerSeat).toBe(15900); // ₹159

    const businessPricing = getPlanPricing('business');
    expect(businessPricing.monthlyPaisePerSeat).toBe(34900); // ₹349
    expect(businessPricing.annualMonthlyPaisePerSeat).toBe(27900); // ₹279
  });

  it('maintains backwards compatibility helpers limitFor and nextPlanFor', () => {
    expect(limitFor('starter', 'seats')).toBe(25);
    expect(limitFor('business', 'branches')).toBeNull();
    expect(limitFor('unknown-plan', 'seats')).toBe(25); // defaults to starter
    expect(nextPlanFor('free')).toBe('Starter');
    expect(nextPlanFor('starter')).toBe('Business');
  });
});

describe('Proration Math (F17)', () => {
  it('calculates prorated charge when adding seats mid-cycle', () => {
    // 5 current seats -> 10 new seats (+5 seats)
    // ₹349/seat/mo = 34900 paise
    // 15 days remaining out of 30 days
    const proration = calculateProration({
      currentSeats: 5,
      newSeats: 10,
      pricePerSeatPaise: 34900,
      daysRemaining: 15,
      daysInCycle: 30,
    });

    // 5 seats * 34900 paise * (15/30) = 87,250 paise (₹872.50)
    expect(proration.additionalSeats).toBe(5);
    expect(proration.chargePaise).toBe(87250);
    expect(proration.refundPaise).toBe(0);
    expect(proration.netAmountPaise).toBe(87250);
  });

  it('calculates prorated credit when removing seats mid-cycle', () => {
    // 10 current seats -> 5 new seats (-5 seats)
    // ₹199/seat/mo = 19900 paise
    // 10 days remaining out of 30 days
    const proration = calculateProration({
      currentSeats: 10,
      newSeats: 5,
      pricePerSeatPaise: 19900,
      daysRemaining: 10,
      daysInCycle: 30,
    });

    // 5 seats * 19900 paise * (10/30) = 33,167 paise
    expect(proration.additionalSeats).toBe(-5);
    expect(proration.chargePaise).toBe(0);
    expect(proration.refundPaise).toBe(33167);
    expect(proration.netAmountPaise).toBe(-33167);
  });

  it('returns 0 when seat count is unchanged', () => {
    const proration = calculateProration({
      currentSeats: 5,
      newSeats: 5,
      pricePerSeatPaise: 19900,
      daysRemaining: 20,
      daysInCycle: 30,
    });

    expect(proration.additionalSeats).toBe(0);
    expect(proration.chargePaise).toBe(0);
    expect(proration.refundPaise).toBe(0);
    expect(proration.netAmountPaise).toBe(0);
  });

  it('handles edge case when daysRemaining is 0', () => {
    const proration = calculateProration({
      currentSeats: 5,
      newSeats: 10,
      pricePerSeatPaise: 34900,
      daysRemaining: 0,
      daysInCycle: 30,
    });

    expect(proration.chargePaise).toBe(0);
    expect(proration.netAmountPaise).toBe(0);
  });
});
