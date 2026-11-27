# Phase 3, task 06: Fix failing tests, the type error and lint

Lint, typecheck and unit tests were made to pass in Phase 1, task 00. This task now covers the production builds, the e2e tests and anything that has failed since then.

**Why:** on 2026-11-26: 6 tests failed, typecheck had 1 error and lint had 1 error. A red check that everyone ignores hides the next real problem.

**What the user gets:** nothing directly. Every check is green, so a new failure is noticed at once.

## Known failures (2026-11-26)
- `apps/web-public/tests/visitor-page.spec.tsx`, "forwards human visitor telemetry events to POST /analytics/events": the test expects the cards service on port 4003, but the route now sends to the analytics service (`ANALYTICS_SERVICE_URL`, default `http://localhost:4011`). Decide which is right from the contract (analytics owns events), then fix the test, not the route.
- `apps/admin-console/tests/feature-flags.spec.tsx` (2 tests), `nfc-fulfilment.spec.tsx` (2 tests), `notifications-delivery-monitor.spec.tsx` (1 test). They broke when `f0483ac` moved these screens to `src/ops-api.ts`. If phase 2 task 07 already fixed them, record that.
- Typecheck: `apps/web-app/src/features/feed/PostCard.tsx(62,44)`: `ReactionType` is not assignable to `'like' | 'celebrate' | ...`. Use the contract type in both places.
- Lint: `scripts/browser-audit-runner.mjs`, one unused variable.

## Files to change
- the files above and their tests

## Steps
1. Fix each failure at its cause. Never delete or skip a test to make it pass. If a test is truly wrong, explain why in the hand-over note.
2. Run every package's tests, not only the changed ones.

## Done when
- `pnpm lint`, `pnpm typecheck` and `pnpm test` all pass with zero failures.
- `/verify` passes.

## Proof to paste
- The final lines of each of the three commands, with counts.
