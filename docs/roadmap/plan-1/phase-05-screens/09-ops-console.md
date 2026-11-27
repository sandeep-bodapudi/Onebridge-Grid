# Phase 5, task 09: Ops console in the new design

**Why:** the ops console uses its own hard-coded colours, emojis and a different orange. Staff need a calm, clear tool too, and it must only show launch features.

**What the user gets:** OneBridge staff can review business verification, look up a company, switch features for a pilot, and check message delivery quickly and correctly.

## Read first
- `apps/admin-console/app/*`, `apps/admin-console/src/*` (after phase 2 task 07)
- `.agent/rules/design-system.md`

## Files to change
- the admin console files and tests

## Steps
1. Use the ui-kit components and tokens (light by default). Remove every emoji and hard-coded colour.
2. Menu: Business verification, Companies, Feature switches, Message delivery. NFC fulfilment and student review stay hidden while their flags are off.
3. Business verification queue: company, GSTIN, documents, a link to check on the GST portal, Approve or Reject with a required reason, both recorded.
4. Companies: search, plan, verification, number of cards, created date; a company page with its flags.

## Done when
- Every ops page uses only ui-kit components, the admin console build passes, and `/verify` passes.

## Proof to paste
- Screenshots of each ops page.
