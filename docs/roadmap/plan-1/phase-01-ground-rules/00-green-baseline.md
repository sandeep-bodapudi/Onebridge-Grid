# Phase 1, task 00: Green baseline

**Why:** lint, typecheck and several tests were already failing on `feat/vps-auth` before Plan 1 started. Fixing them first ensures every subsequent task starts from a clean green baseline.

**What the user gets:** nothing directly. Reliable checks so any new regression is caught immediately.

## Files to change
- `scripts/browser-audit-runner.mjs`
- `apps/web-app/src/features/feed/PostCard.tsx`
- `services/organization/src/infrastructure/mongo-import-job.repository.ts`
- `services/organization/src/application/import.service.ts`
- `services/organization/tests/import-execution.spec.ts`
- `apps/admin-console/tests/feature-flags.spec.tsx`
- `apps/admin-console/tests/nfc-fulfilment.spec.tsx`
- `apps/admin-console/tests/notifications-delivery-monitor.spec.tsx`
- `apps/web-public/tests/visitor-page.spec.tsx`
- `edge/shortlink/tests/worker.spec.ts`
- Follow-up notes in `docs/roadmap/plan-1/` task files

## Steps
1. Find every lint, typecheck and test failure without bailing early (`pnpm lint ; pnpm typecheck ; pnpm -r --no-bail test`).
2. Fix the real cause of each failure without skipping/weakening tests or disabling lint rules:
   - Remove unused `_isOrangeBg` in `scripts/browser-audit-runner.mjs`.
   - Align `PostCard.tsx` reaction type to `@onebridge/api-contracts` (`ReactionInput['kind']`) and remove the unsupported `'support'` button.
   - Fix the `ImportService` race condition with an atomic `pending` -> `processing` claim in `MongoImportJobRepository.claimPendingJob` plus an in-flight per-`jobId` promise map, and add a concurrent execution test.
   - Mock `opsApi` in the 3 failing `apps/admin-console` specs and await async UI updates with `findBy*`/`waitFor`.
   - Update `apps/web-public/tests/visitor-page.spec.tsx` to expect port `4011` and forwarded headers (`Content-Type`, `X-Forwarded-For`, `User-Agent`).
   - Stub global `fetch` in `edge/shortlink/tests/worker.spec.ts` (`AC-2: resolves active short link in <100ms with 302 redirect`) so the unit test does not trigger real network DNS/HTTP initialization during the `< 100ms` timing assertion.
3. Record deferred follow-up items in the phase 2, 3 and 4 task files.
4. Run the full test suite 3 times in a row to confirm the import race is gone.

## Done when
- `pnpm lint`, `pnpm typecheck` and `pnpm test` pass with zero failures across 3 consecutive `pnpm test` runs.

## Proof to paste
- Before and after outputs for `pnpm lint`, `pnpm typecheck` and all 3 `pnpm test` runs in `docs/roadmap/plan-1/handover/phase-01.md`.

