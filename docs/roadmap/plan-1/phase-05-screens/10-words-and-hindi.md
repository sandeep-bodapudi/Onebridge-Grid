# Phase 5, task 10: Plain words and Hindi pass

**Why:** the founder wants the product to be clear for everyone. Internal words (seat, tenant, share-back, KYB, offboard, standee) still appear in places, and some screens have no Hindi.

**What the user gets:** every screen speaks the customer's language, in English and Hindi.

## Read first
- `.agent/rules/design-system.md` ("Plain words" table)
- the i18n setup used by the apps (for example `apps/web-app/src/features/onboarding/i18n.ts`, the `copy` objects in ui-kit components, and the `eslint-plugin-i18next` configuration)

## Files to change
- every customer-facing string in `apps/web-app`, `apps/web-public`, `packages/ui-kit`, and the email templates in `packages/shared/src/email/`

## Steps
1. Search the customer-facing text for the internal words and replace them with the plain words. Error messages say what happened and how to fix it.
2. Move any hard-coded strings into the i18n layer; turn on the i18next lint rule for `apps/*/src` and `apps/*/app` so new hard-coded strings fail lint.
3. Add Hindi for every string. Machine translation is allowed only as a first draft: list the Hindi strings in `docs/roadmap/plan-1/handover/hindi-review.md` for a native speaker to check (founder task).
4. Indian number format everywhere (12,48,000), dates as "26 Nov 2026".
5. Empty the lint baseline from phase 4 task 04 (no hex colours, no emojis left in app code).

## Done when
- `git grep -niE "\b(seat|tenant|share-back|shareback|KYB|offboard|standee)\b"` over customer-facing strings finds nothing (code identifiers may keep these names).
- The i18next lint rule is on and passes; the phase 4 baseline is empty; `/verify` passes.

## Proof to paste
- The grep output (empty), lint output, and screenshots of 3 screens in Hindi.
