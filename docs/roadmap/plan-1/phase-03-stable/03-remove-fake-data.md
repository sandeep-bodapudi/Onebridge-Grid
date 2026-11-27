# Phase 3, task 03: Remove all fake and placeholder data

**Why:** principle 5 (honest product). On 2026-11-26 the review found:
- The feed's profile panel shows "Aarav Sharma, VP Procurement, Mumbai, 1,248 followers, 42 posts, Analytics +18%, Network Graph 500+" for **every** user (`apps/web-app/src/features/feed/LeftProfileRail.tsx`, around lines 37 to 61).
- Hard-coded trending hashtags and active RFQs (`RightTrendingRail.tsx`, `TRENDING_HASHTAGS`, `ACTIVE_RFQS`).
- Billing shows "Current subscription: Active, Starter plan" when the payments service cannot be reached (`apps/web-app/src/features/billing/BillingFeature.tsx` lines 34 to 36 and 112 to 266 default to `'starter'`).
- The NFC screen and the ops console fall back to made-up data (`apps/web-app/src/features/nfc/NfcFeature.tsx`, `apps/admin-console/src/ops-api.ts`, `apps/admin-console/app/tenants/page.tsx`).
- **Follow-up (from Phase 1, task 00):** admin console handlers (NFC QC, NFC dispatch, retry deliveries, feature flag toggle and save) ignore the API result and show success when the request fails — show an error and do not change the screen. Also remove `INITIAL_NFC_ORDERS` and any other seed rows in admin pages.

**What the user gets:** every number, name and status on screen is real. If something cannot load, the screen says so.

## Read first
- The files above
- Search for more: `git grep -nE "fallback|MOCK_|mock(Data|Posts)|DEMO_|placeholder|\?\? (1248|42)|'starter'" apps/*/src apps/*/app`

## Files to change
- the files found above, and their specs

## Steps
1. Remove every hard-coded person, number, percentage, hashtag, RFQ and plan status from the product code (tests and the demo seed may keep demo data).
2. When data is missing, show an honest state: "Could not load your plan. Try again." or an empty state that teaches. The feed's left panel uses the signed-in person's real profile and real counts, or hides counts it does not have.
3. Billing: when the subscription request fails, show the error, not "Active".
4. Add a lint check (`no-restricted-syntax` or a small script in CI) that fails on obvious placeholders in app code: the strings `Aarav Sharma`, `1,248`, `+18%`, `500+`, and `?? 'starter'`.
5. Add tests: billing with a failed request shows the error; the feed panel with no profile shows no counts.

## Done when
- With the payments service stopped, Billing shows the error message (screenshot).
- The feed's profile panel shows the signed-in person's real name (screenshot), even though the feed is switched off later in task 04 (test it before that task, or with the flag on).
- `/verify` passes.

## Proof to paste
- Screenshots and test output, and the placeholder check output.
