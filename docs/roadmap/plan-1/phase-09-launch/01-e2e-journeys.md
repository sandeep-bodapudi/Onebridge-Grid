# Phase 9, task 01: End-to-end journeys J1 to J7 in CI

**Why:** the seven journeys are the definition of "the product works". They must be checked automatically on every change.

**What the user gets:** nothing directly. The core product cannot break unnoticed.

## Read first
- `docs/roadmap/plan-1/README.md` (the journeys table)
- `playwright.config.*` (`testDir: './tests/e2e'`, `baseURL: http://localhost:3000`, `webServer`)
- `tests/e2e/*` (existing: login, MFA owner, card share-back lead, NFC proof order, student plan) and `tests/e2e/totp-helper.ts`

## Files to change
- `tests/e2e/journeys/j1-*.e2e.spec.ts` to `j7-*.e2e.spec.ts` (new), `playwright.config.*`, `.github/workflows/ci.yml`

## Steps
1. One Playwright test per journey, using only what a real person sees and clicks (labels and roles, not internal ids). Fake adapters for WhatsApp, email and Razorpay, with assertions on what they received (for J3 and J7 also the time from submit to send, under 60 seconds).
2. Use alternate ports in the config (never 3000 on this machine; CI may use any).
3. Run them in CI on every pull request; keep the old e2e tests if their features are on, mark the switched-off features' tests as running only with their flag on.
4. Each journey also runs at a phone size (375 px) for the screens a phone user would see (J3, J4 on My card, J7).

## Done when
- All seven pass locally and in CI, twice in a row (no flaky tests).

## Proof to paste
- The Playwright report summary and the CI run link.
