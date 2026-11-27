---
description: Run every check that proves a task is done. Paste the output into the hand-over note.
---

# /verify

Run these from the repository root, in this order. Every step must pass. Copy the last lines of each command's output (with the pass and fail counts) into the hand-over note.

1. Install exactly what the lockfile says:
   `pnpm install --frozen-lockfile`
2. Lint, with zero errors:
   `pnpm lint`
3. Typecheck every package, with zero errors:
   `pnpm typecheck`
4. Unit and integration tests:
   `pnpm test`
   - On this Windows machine SWC may fail to load. If `pnpm test` fails with an SWC or native binding error (not a test failure), use the fallback in `docs/plans/pending-work.md` section 5.5 for each package, set `TEMP` and `TMP` to `D:\Onebridge projects\.tmp-mongo`, and **delete every `vitest.noswc.config.ts` afterwards**. Say in the hand-over note that the fallback was used.
5. Build all packages and services:
   `pnpm -r --if-present run build`
6. Production builds of the three apps (each must end with "Compiled successfully"):
   - `pnpm --filter @onebridge/web-app build`
   - `pnpm --filter @onebridge/web-public build`
   - `pnpm --filter @onebridge/admin-console build`
7. Endpoint security check (exists from phase 1 task 03):
   `pnpm check:endpoints`
8. Start the stack on the alternate ports (never touch port 3000):
   `WEB_APP_PORT=3002 WEB_PUBLIC_PORT=3003 pnpm dev`
   Wait for "Services ready", then check each service's `/healthz` answers 200, and open `http://localhost:3002/login` and `http://localhost:3003/search` (both 200). Stop the stack afterwards.
9. End-to-end tests (from phase 9 task 01 they cover journeys J1 to J7):
   `pnpm test:e2e`
10. `git status` shows only the files the task meant to change. No `vitest.noswc.config.ts`, no `.env`, no build output.

If any step fails, the task is **Not done**. Fix it inside the task, or stop and write the failing output in the hand-over note.
