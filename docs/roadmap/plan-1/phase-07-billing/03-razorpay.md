# Phase 7, task 03: Razorpay checkout and renewals (J6)

**Why:** journey J6: the owner picks a plan, pays, and gets a GST invoice.

**What the user gets:** paying by UPI, card or net banking in a few taps, with automatic renewal and clear messages when a payment fails.

## Founder task first
A Razorpay account with test keys (live keys come in phase 8). Plans created in the Razorpay dashboard to match `D-PLAN-PRICES`, or created by our code (decide and record).

## Read first
- `services/payments/src/infrastructure/razorpay-payment-gateway.ts`, `fake-payment-gateway.ts`
- `services/payments/src/presentation/subscription.controller.ts`, `webhook.controller.ts` (signature check stays)
- dunning and lapse logic (7-day grace, then the reduced mode)

## Files to change
- the payments service, `apps/web-app/src/features/billing/`, tests

## Steps
0. **Fix the plan ID first (bug found 2026-12-08).** `razorpay-payment-gateway.ts` sends our own plan name (`plan_id: params.plan`, for example `starter`) to Razorpay, which expects the ID of a plan created in Razorpay (`plan_...`). Real checkout would be rejected. Map each plan **and** interval (monthly, annual) to its Razorpay plan ID, read from settings (`.env.production.example`); fail at start-up in production if one is missing, and never send our plan name. Add a gateway test that checks the exact `plan_id` and `total_count` sent. Also check `total_count` against Razorpay's current limits for monthly and annual plans.
1. Checkout from Settings, then Plan and billing: choose plan and interval, see the total with GST, pay with Razorpay Checkout (test mode), return to a clear "Paid. Your Business plan is active." screen.
2. Webhooks: payment captured, subscription charged, payment failed, subscription cancelled. Each handled idempotently (the same event twice changes nothing).
3. Failed renewal: email and in-app message to owners on day 0, 3 and 6 with a "Pay now" link; on day 7 the company goes to the reduced mode already built (cards stay visible, basic only); paying restores everything at once.
4. Changing plans and people mid-cycle uses the existing proration; the owner sees the amount before confirming.
5. Tests with the fake gateway and recorded Razorpay test-mode webhook bodies.

## Done when
- J6 in Razorpay test mode on the dev stack: pay, plan active, invoice created (task 04).
- A simulated failed renewal goes through the reminders and the reduced mode, then recovers after payment.
- `/verify` passes.

## Proof to paste
- Screenshots of each step, webhook logs (no personal data), test output.
