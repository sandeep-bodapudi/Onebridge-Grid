# Phase 7, task 01: Plans and limits

**Why:** idea F, approved. Paid plans only, as decided in `.agent/AGENTS.md` (no free plan): Starter and Business, Enterprise by contact. Limits must match what the pricing page promises.

**What the user gets:** clear plans, and clear "upgrade" messages instead of silent failures when a limit is reached.

## Founder task first
The founder sets: the monthly and yearly price of Starter and Business (in INR, GST extra or included, decide which), the number of people per plan, and which features differ (for example custom enquiry routing, spreadsheet import, daily summary, removing "Website by OneBridge"). **Without these numbers, stop and ask. Do not invent prices.** Record the answer as `D-PLAN-PRICES` in `docs/decisions.md`.

## Read first
- `packages/shared/src/` plan limits (search `PlanLimits`), `services/payments` (plans, subscriptions, proration)
- `.agent/AGENTS.md` (paid plans only; `payment_after_first_card` flag)

## Files to change
- the shared plan limits, `services/payments` plan definitions, the places that enforce limits (organization seats, cards features), tests

## Steps
1. One source of truth for plans in `packages/shared` (browser-safe, exported from `@onebridge/shared/browser`), used by payments, organization, cards and the web app.
2. Enforce limits on the server: adding a person beyond the plan, using a Business-only feature on Starter. The answer is a clear problem response the web app turns into "Your Starter plan includes up to N people. Upgrade to Business to add more." with an Upgrade button.
3. Decide with the founder when payment happens: before the first card, or after (the existing `payment_after_first_card` flag). Record it.
4. Tests for every limit.

## Done when
- Limits are enforced on the server and shown clearly in the app; `/verify` passes.

## Proof to paste
- The decision text, test output, screenshot of an upgrade message.
