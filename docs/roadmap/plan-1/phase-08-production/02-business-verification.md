# Phase 8, task 02: Business verification at launch

**Why:** the verified badge is the heart of "trust is the product". Today `services/organization` always uses `FakeGstVerifier` (`organization.module.ts` around line 527), so every correctly formatted GSTIN would pass.

**What the user gets:** the verified badge means a OneBridge check really happened.

## Founder decision first
Choose one for launch and record it as `D-KYB-LAUNCH` in `docs/decisions.md`:
- **A. Staff review:** OneBridge staff check each GSTIN on the government GST portal and the uploaded documents, then approve or reject in the ops console. No cost, slower (target: within 1 working day).
- **B. GST API provider:** automatic check through a paid GST verification API, with staff review only for mismatches.

## Read first
- `services/organization/src/application/kyb.service.ts`, `src/domain/gst-verifier.interface.ts`, `src/infrastructure/fake-gst-verifier.ts`, `organization.module.ts`
- the ops console business verification page (phase 5 task 09)

## Files to change
- the organization KYB code, the ops console page, the web app verification screen in Settings, tests

## Steps
1. Production must never use `FakeGstVerifier` (use `assertNotFakeInProduction`).
2. For A: a `ManualGstVerifier` that puts every submission in the staff queue with status "Under review", and the ops page shows the GSTIN with a link to the GST portal's search page. For B: the provider adapter behind the existing interface, with a timeout and a fallback to the staff queue.
3. The company sees the status in plain words: "Under review (usually within 1 working day)", "Verified", or "Not verified: <reason and how to fix it>". An email tells them when it changes.
4. Tests for each status and for production refusing the fake verifier.

## Done when
- The chosen path works end to end on the dev stack (submit, review, badge shows on the card), and `/verify` passes.

## Proof to paste
- The decision, screenshots of each status, test output.
