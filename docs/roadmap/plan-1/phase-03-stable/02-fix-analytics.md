# Phase 3, task 02: Fix Analytics

**Why:** opening Analytics in the dashboard crashes the whole page to blank (`Cannot read properties of undefined (reading 'length')` in `AnalyticsFeature.tsx`). The screen expects the leaderboard as `{ entries: [...] }`; the server returns `{ items: [...] }`. The screen also sends `periodDays`, while the server reads `period` (`7d`, `30d`...), so the period choice is ignored. The unit test passed only because its fake data used the wrong shape too.

**What the user gets:** Analytics opens and shows the right numbers for the chosen period.

## Read first
- `apps/web-app/src/features/analytics/AnalyticsFeature.tsx` (around lines 60 to 100 and 385 to 400)
- `apps/web-app/src/features/analytics/AnalyticsFeature.spec.tsx`
- `apps/web-app/src/api-client.ts` (`getAnalyticsSummary`, `getAnalyticsTimeseries`, `getAnalyticsLeaderboard`, around line 2330)
- `services/analytics/src/presentation/analytics-query.controller.ts`
- `services/analytics/src/application/analytics-query.service.ts` (`getLeaderboard` returns `{ items }`)
- `packages/api-contracts` (the analytics schemas: the contract is the source of truth)

## Files to change
- the contract in `packages/api-contracts` if it disagrees with the server
- `apps/web-app/src/api-client.ts`, `AnalyticsFeature.tsx`, `AnalyticsFeature.spec.tsx`
- `services/analytics` only if the server disagrees with the contract

## Steps
1. Decide the shape from the contract. Make server, client and screen agree on it. Use the generated contract types in the client so a mismatch is a type error next time.
2. Send the period the way the server reads it.
3. The screen must never crash on an empty or failed response: show "No data for this period yet" or "Could not load. Try again."
4. Rewrite the spec so its fake responses are typed with the contract types (a wrong shape fails to compile).
5. Add a contract test in `services/analytics/tests` that checks the controller's response against the schema.
6. **Follow-up (from Phase 1, task 00):** check that the visitor IP forwarded by `web-public` is never stored or logged in raw form.

## Done when
- In the browser, Analytics opens for an owner and shows numbers; switching the period changes the request and the numbers.
- An empty company shows the empty message, not a crash.
- `/verify` passes.

## Proof to paste
- Screenshots (data, empty, error).
- Test output for the analytics spec and the contract test.
