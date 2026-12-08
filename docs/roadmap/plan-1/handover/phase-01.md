# Phase 1 hand-over: Ground rules

## Task 00: Green baseline
**Status:** Done
**Branch and commits:** `launch/phase-01-ground-rules`, `76fbb90`
**What changed:** Fixed all 10 pre-existing lint, typecheck, and test failures on `feat/vps-auth` before starting Plan 1 tasks. Removed an unused variable in the browser audit script, aligned `PostCard` reaction types to the API contract (`like`, `insightful`, `celebrate`), fixed a concurrent batch execution race in the employee CSV importer using an atomic `pending` to `processing` database claim plus an in-flight promise map, mocked `opsApi` and awaited async UI updates in three admin-console test files, updated the public analytics route test to expect port `4011` and forwarded headers, and stubbed `fetch` in the edge shortlink unit test so it never calls an external host. Deferred follow-up security, fake-data, IP-privacy, and `#F68713` brand-colour checks were written into the Phase 2, 3, and 4 task files.
**Proof:**

Before (`pnpm lint ; pnpm -r --no-bail --if-present run typecheck ; pnpm -r --workspace-concurrency=1 --no-bail --if-present run test`):
```text
D:\Onebridge projects\Onebridge grid\scripts\browser-audit-runner.mjs
  265:15  error  '_isOrangeBg' is assigned a value but never used  @typescript-eslint/no-unused-vars
✖ 1 problem (1 error, 0 warnings)
LINT_EXIT=1

apps/web-app typecheck: src/features/feed/PostCard.tsx(62,44): error TS2345: Argument of type 'ReactionType' is not assignable to parameter of type '"like" | "celebrate" | "insightful"'.
TYPECHECK_EXIT=1

services/organization (run 1): FAIL tests/import-execution.spec.ts:256 (1 failed | 188 passed (189))
apps/admin-console: FAIL feature-flags.spec.tsx (2 failed), nfc-fulfilment.spec.tsx (2 failed), notifications-delivery-monitor.spec.tsx (1 failed) — Test Files 3 failed | 3 passed (6), Tests 5 failed | 23 passed (28)
apps/web-public: FAIL visitor-page.spec.tsx:243 (expected http://localhost:4003/analytics/events, received http://localhost:4011/analytics/events) — Test Files 1 failed | 5 passed (6), Tests 1 failed | 34 passed (35)
edge/shortlink (first 3x run before fetch stub): FAIL tests/worker.spec.ts:43 (expected 122.36350000000016 to be less than 100) — Test Files 1 failed (1), Tests 1 failed | 5 passed (6)
```

After (`pnpm lint && pnpm typecheck` + 3 consecutive `pnpm test` runs):
```text
pnpm lint: exit 0 (0 problems)
pnpm typecheck: 22 of 23 workspace projects Done (exit 0)

=== RUN 1 ===
edge/shortlink: Test Files 1 passed (1), Tests 6 passed (6), Duration 885ms
packages/api-contracts: Test Files 1 passed (1), Tests 6 passed (6), Duration 1.03s
packages/shared: Test Files 25 passed (25), Tests 168 passed (168), Duration 38.51s
packages/ui-kit: Test Files 12 passed (12), Tests 145 passed (145), Duration 165.37s
services/analytics: Test Files 3 passed (3), Tests 23 passed (23), Duration 20.83s
services/calls: Test Files 1 passed (1), Tests 7 passed (7), Duration 18.17s
services/cards: Test Files 19 passed (19), Tests 170 passed (170), Duration 147.62s
services/graph: Test Files 2 passed (2), Tests 9 passed (9), Duration 7.58s
services/identity: Test Files 37 passed (37), Tests 203 passed (203), Duration 85.65s
services/media: Test Files 2 passed (2), Tests 16 passed (16), Duration 6.07s
services/messaging: Test Files 2 passed (2), Tests 20 passed (20), Duration 12.81s
services/moderation: Test Files 1 passed (1), Tests 4 passed (4), Duration 5.50s
services/notifications: Test Files 8 passed (8), Tests 48 passed (48), Duration 11.77s
services/organization: Test Files 19 passed (19), Tests 190 passed (190), Duration 106.36s
services/payments: Test Files 11 passed (11), Tests 45 passed (45), Duration 49.21s
services/profiles: Test Files 2 passed (2), Tests 24 passed (24), Duration 10.52s
services/requirements: Test Files 2 passed (2), Tests 6 passed (6), Duration 6.45s
services/search: Test Files 1 passed (1), Tests 12 passed (12), Duration 5.90s
services/social: Test Files 3 passed (3), Tests 20 passed (20), Duration 18.52s
apps/admin-console: Test Files 6 passed (6), Tests 28 passed (28), Duration 29.76s
apps/web-app: Test Files 34 passed (34), Tests 190 passed (190), Duration 135.43s
apps/web-public: Test Files 6 passed (6), Tests 35 passed (35), Duration 24.49s
root tests: Test Files 7 passed (7), Tests 69 passed (69), Duration 35.61s
Total Run 1: 206 test files passed, 1,436 tests passed

=== RUN 2 ===
edge/shortlink: Test Files 1 passed (1), Tests 6 passed (6), Duration 379ms
packages/api-contracts: Test Files 1 passed (1), Tests 6 passed (6), Duration 324ms
packages/shared: Test Files 25 passed (25), Tests 168 passed (168), Duration 33.98s
packages/ui-kit: Test Files 12 passed (12), Tests 145 passed (145), Duration 48.34s
services/analytics: Test Files 3 passed (3), Tests 23 passed (23), Duration 6.14s
services/calls: Test Files 1 passed (1), Tests 7 passed (7), Duration 6.67s
services/cards: Test Files 19 passed (19), Tests 170 passed (170), Duration 67.64s
services/graph: Test Files 2 passed (2), Tests 9 passed (9), Duration 5.79s
services/identity: Test Files 37 passed (37), Tests 203 passed (203), Duration 80.78s
services/media: Test Files 2 passed (2), Tests 16 passed (16), Duration 6.53s
services/messaging: Test Files 2 passed (2), Tests 20 passed (20), Duration 14.31s
services/moderation: Test Files 1 passed (1), Tests 4 passed (4), Duration 5.40s
services/notifications: Test Files 8 passed (8), Tests 48 passed (48), Duration 12.00s
services/organization: Test Files 19 passed (19), Tests 190 passed (190), Duration 93.21s
services/payments: Test Files 11 passed (11), Tests 45 passed (45), Duration 40.66s
services/profiles: Test Files 2 passed (2), Tests 24 passed (24), Duration 9.07s
services/requirements: Test Files 2 passed (2), Tests 6 passed (6), Duration 6.66s
services/search: Test Files 1 passed (1), Tests 12 passed (12), Duration 5.62s
services/social: Test Files 3 passed (3), Tests 20 passed (20), Duration 12.15s
apps/admin-console: Test Files 6 passed (6), Tests 28 passed (28), Duration 22.62s
apps/web-app: Test Files 34 passed (34), Tests 190 passed (190), Duration 185.00s
apps/web-public: Test Files 6 passed (6), Tests 35 passed (35), Duration 35.63s
root tests: Test Files 7 passed (7), Tests 69 passed (69), Duration 37.46s
Total Run 2: 206 test files passed, 1,436 tests passed

=== RUN 3 ===
edge/shortlink: Test Files 1 passed (1), Tests 6 passed (6), Duration 773ms
packages/api-contracts: Test Files 1 passed (1), Tests 6 passed (6), Duration 572ms
packages/shared: Test Files 25 passed (25), Tests 168 passed (168), Duration 36.04s
packages/ui-kit: Test Files 12 passed (12), Tests 145 passed (145), Duration 73.57s
services/analytics: Test Files 3 passed (3), Tests 23 passed (23), Duration 9.56s
services/calls: Test Files 1 passed (1), Tests 7 passed (7), Duration 9.11s
services/cards: Test Files 19 passed (19), Tests 170 passed (170), Duration 101.05s
services/graph: Test Files 2 passed (2), Tests 9 passed (9), Duration 10.10s
services/identity: Test Files 37 passed (37), Tests 203 passed (203), Duration 133.93s
services/media: Test Files 2 passed (2), Tests 16 passed (16), Duration 10.83s
services/messaging: Test Files 2 passed (2), Tests 20 passed (20), Duration 22.93s
services/moderation: Test Files 1 passed (1), Tests 4 passed (4), Duration 9.26s
services/notifications: Test Files 8 passed (8), Tests 48 passed (48), Duration 20.82s
services/organization: Test Files 19 passed (19), Tests 190 passed (190), Duration 172.01s
services/payments: Test Files 11 passed (11), Tests 45 passed (45), Duration 63.04s
services/profiles: Test Files 2 passed (2), Tests 24 passed (24), Duration 13.65s
services/requirements: Test Files 2 passed (2), Tests 6 passed (6), Duration 9.95s
services/search: Test Files 1 passed (1), Tests 12 passed (12), Duration 7.64s
services/social: Test Files 3 passed (3), Tests 20 passed (20), Duration 20.59s
apps/admin-console: Test Files 6 passed (6), Tests 28 passed (28), Duration 39.04s
apps/web-app: Test Files 34 passed (34), Tests 190 passed (190), Duration 217.75s
apps/web-public: Test Files 6 passed (6), Tests 35 passed (35), Duration 34.14s
root tests: Test Files 7 passed (7), Tests 69 passed (69), Duration 38.68s
Total Run 3: 206 test files passed, 1,436 tests passed
```
**Not done or open questions:** None
**Suggestions (not done):** Follow-up items recorded in `phase-02-security/02-company-from-login.md`, `phase-03-stable/02-fix-analytics.md`, `phase-03-stable/03-remove-fake-data.md`, and `phase-04-design/04-gallery-and-contrast.md`.

## Task 01: Remove committed tool files
**Status:** Done
**Branch and commits:** `launch/phase-01-ground-rules`, `5dda946`
**What changed:** Removed the 400 `.agents/` skill files, `.claude/launch.json`, and `skills-lock.json` from Git tracking while keeping all of them on disk for local tools. Added `.agents/`, `.claude/`, `skills-lock.json`, `vitest.noswc.config.ts`, and `**/vitest.noswc.config.ts` to `.gitignore` (alongside `.superpowers/`). Confirmed `.agent/rules/` and `.agent/workflows/` remain tracked and no repository code imports the untracked tool paths.
**Proof:**
```text
(git ls-files .agents .claude skills-lock.json | Measure-Object -Line).Lines -> 0
git ls-files .agent/rules/ .agent/workflows/ -> 6 files:
  .agent/rules/design-system.md
  .agent/rules/product-principles.md
  .agent/rules/proof-of-done.md
  .agent/workflows/phase-gate.md
  .agent/workflows/start-task.md
  .agent/workflows/verify.md
Test-Path .agents, .claude/launch.json, skills-lock.json -> True, True, True

git show --stat HEAD | Select-Object -Last 3:
 .gitignore                                         |    5 +
 skills-lock.json                                   |  371 --
 403 files changed, 5 insertions(+), 70243 deletions(-)

/verify steps 1-4 (gated before commit 5dda946):
- pnpm install --frozen-lockfile: Done in 1.7s (Scope: all 23 workspace projects)
- pnpm lint: exit 0
- pnpm typecheck: 22 of 23 workspace projects Done (exit 0)
- pnpm test: 206 test files passed, 1,436 tests passed (edge/shortlink 6, api-contracts 6, shared 168, ui-kit 145, analytics 23, calls 7, cards 170, graph 9, identity 203, media 16, messaging 20, moderation 4, notifications 48, organization 190, payments 45, profiles 24, requirements 6, search 12, social 20, admin-console 28, web-app 190, web-public 35, root 69)
```
**Not done or open questions:** None
**Suggestions (not done):** None


## Task 02: CI builds and starts the real app
**Status:** In progress (waiting for a CI run that gets to the end, and the deliberate-break test)
**Branch and commits:** `launch/phase-01-ground-rules`, `a5486c8`, `9fa81e1` (both pushed)
**What changed:** CI now runs on every pull request and on `feat/**` and `launch/**` pushes, builds every service and all three apps, and starts the production API and two web apps (`pnpm check:start`). The check found that the production API could not start (the media service's settings loader had a different name), which is fixed. CI itself had failed at install on every run since at least 2026-10-12 because it used pnpm 9; it now uses the version in `package.json`.
**Proof:**
```text
pnpm check:start
$ node scripts/check-start.mjs
Starting the production API
  identity       ok
  organization   ok
  cards          ok
  profiles       ok
  social         ok
  search         ok
  messaging      ok
  notifications  ok
  moderation     ok
  payments       ok
  analytics      ok
  media          ok
  calls          ok
  graph          ok
  requirements   ok
  mongo          ok
Starting the web apps
  web-app        /login answered 200
  web-public     /search answered 200
Start check passed
```
**Deliberate break, run on GitHub:**
- Broken commit `34a092f` failed at "Build All Services": https://github.com/sandeep-bodapudi/Onebridge-Grid/actions/runs/48040110001
- Revert `b0d4569`: build, start and unit tests passed; the browser tests and the package audit still failed: https://github.com/sandeep-bodapudi/Onebridge-Grid/actions/runs/48041205027

**Not done or open questions:** No CI run has yet passed to the end. The package audit is fixed in Phase 2; the browser tests are still failing (see `phase-02.md`).
**Suggestions (not done):** None

## Task 03: Automatic endpoint security check
**Status:** In progress (built and passing on this machine; not pushed, so not yet in CI)
**Branch and commits:** `launch/phase-01-ground-rules`, `d75bdc6` (local only)
**What changed:** `pnpm check:endpoints` starts the production API and calls all 301 routes the way an outsider would. It checks against the real production runner instead of starting each service inside the test, so it tests what customers run. 144 findings are listed in `tests/security/known-open.ts`; 39 of them answered with success. The most serious: any signed-in person can read another company's staff list.
**Proof:**
```text
pnpm check:endpoints
 Test Files  1 passed (1)
      Tests  3 passed (3)

With a dummy route added to the media controller:   1 failed  (+ "GET media/media/dummy-unclassified")
With one entry removed from known-open.ts:          1 failed  (+ "no sign-in: GET identity/ops/flags")
Full suite on the same tree: pnpm lint, pnpm typecheck passed; pnpm test: 1444 passed
```
**Not done or open questions:** The repository is public on GitHub. The founder decides whether to make it private before the list of weak points is pushed.
**Suggestions (not done):** None
