# Phase 3 hand-over: Stable and honest

## Summary

Every screen now shows real data or says plainly that there is none, and the Analytics page loads with correct numbers. Features that are not part of the first release are switched off and can be switched on per company from the ops console. The production settings now match the code: before this, the live build would have failed or quietly lost visitor tracking and messages. All the checks pass, including the browser journeys on desktop and phone sizes.

| Task | Status |
|---|---|
| 01 Browser-safe shared package | Done |
| 02 Fix Analytics | Done |
| 03 Remove all fake and placeholder data | Done |
| 04 Switch off out-of-scope features | Done |
| 05 Dev stack starts every launch service | Done |
| 06 Fix failing tests, type error and lint | Done |
| 07 Production configuration gaps | In progress: `docker compose config` not run, Docker is not installed here |

Branch `launch/phase-03-stable`. Commits: `31a9f19` (01), `1434223` (02), `41683f0` (03), `5c2acb6` (04), `cb3c07b` (05), `5e7a557`, `fc0e3ca`, `63aa14d` (06), `b1b035d` (07).

The Phase 2 tasks waited only on `/verify` steps that failed then (six browser tests, a build warning). Those pass on this branch, so Phase 2 is now marked Done.

## `/verify` output (2026-12-08)

```text
pnpm install --frozen-lockfile : Lockfile is up to date
pnpm lint                      : passed
pnpm typecheck                 : passed
pnpm test                      : 221 test files passed, 1,546 tests passed
pnpm -r run build              : passed; the three apps "Compiled successfully"
pnpm check:start               : Start check passed
pnpm check:endpoints           : Test Files 1 passed (1), Tests 5 passed (5)
dev stack /healthz             : 200 on all 15 services (4001 to 4015)
                                 web app /login 200, public /privacy 200
pnpm test:e2e                  : 12 passed (1.5m)
git status                     : clean
```

Also run, because CI runs them: `check:scripts` passed; `check:budgets` passed (visitor card 130.68 KB, limit 300 KB); `pnpm audit --prod` shows 2 low and 8 moderate, none high.

Notes on the output:
- `/verify` step 8 asks for the public `/search` page to answer 200. Task 04 switched search off, so it answers 404 as it should. `/privacy` was checked instead; `check:start` and the browser tests use it too.
- The build prints `fetch failed` while preparing public pages, because no API runs during a build.
- `check:start` printed one `ECONNRESET` while shutting down, after "Start check passed".

## Feature switches (task 04)

With the switches off, the public `/search`, `/directory`, `/board` and `/in/...` pages and the app's `/profile`, `/network/search`, `/feed`, `/network/requirements`, `/calls` and `/dashboard/nfc` show "not found".

```text
/feed, signed in, switch off                          : 404
after switching network_feed on for Acme in ops       : 200
the same switch, for every other company              : off
switched off again                                    : 404
```

## Production settings (task 07)

- The build now includes the analytics, graph and requirements services. Without them the live API would not have started.
- The ops console is deployed on `ops.<domain>` (`D-OPS-CONSOLE-HOST` in `docs/decisions.md`).
- The container image used Node 20 and pnpm 9; the project uses Node 24 and pnpm 12.10.1. Changed, **not built**: Docker is not installed here, and CI does not build the image. Phase 8 must build it first.
- The live API now refuses to start without WhatsApp settings instead of pretending to send. SMS and push are off until their keys are set, and the ops console says so.
- `scripts/grant-ops-role.mjs` could not have run inside the production image; fixed.
- `/calls` stays routed to the web app (it answers "not found" while switched off), so the switch works without a server change.

`docker-compose.yml` was parsed as YAML (services: caddy, mongo, mongo-init, api, web-app, web-public, admin-console) and checked by `tests/production-config.spec.ts`.

## Other differences from the task files

- Task 05 was done before 02 and 03, because they needed the services running.
- Task 01 is tested by walking the import graph, not in a browser-like test environment.
- Task 02 was committed without `check:endpoints`; the one route missing from the inventory was added in task 04.

## Found along the way

1. The message box could clear itself just after a chat opened and lose what was typed. Fixed.
2. A notifications test failed after 10 pm because of quiet hours. The test now uses a fixed time.
3. **Test runs leave temporary databases behind** in `.tmp/mongo-tmp`: 156 GB, which filled drive D:. Today's were deleted (57 GB free). About 100 GB of older ones remain. The leak itself is not fixed.

## Still to do later

- Employees have no leads screen yet (Phase 5 task 08).
- The NFC order checkout only simulates payment. It stays switched off until built.
- The public analytics endpoint accepts any company, card and time a caller sends.
- The dashboard still assumes the starter plan when deciding which sections to show.
- Fix the leftover test databases.

## Screenshots

`handover/screens/p3-*` (375 and 1280 px). The new "channels off" notice in the ops console appears only on a production server; it is covered by a test, with no screenshot.

## Questions for you

1. May I delete the old test databases in `.tmp/mongo-tmp` (about 100 GB)?
2. Which WhatsApp provider will you use? The live site will not start without it (MSG91 is what the code supports).
3. A lead that arrives between 10 pm and 7 am is never sent on WhatsApp or SMS, not even in the morning. It still arrives in the app and by email. Keep it, or send it at 7 am?
4. Do you approve the design mockups? Phase 4 cannot start without that.

From Phase 2, still open: is view-only support access right; the GitHub repository is public (I recommend private); switch off the old Render demo; allow the 9 placeholder matches the secret scan reports in old commits.
