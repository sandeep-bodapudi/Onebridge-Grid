# Phase 3, task 04: Switch off out-of-scope features

**Why:** the launch is cards, leads, company website and chat (plan section 2). Network and later features stay in the code but must be switched off, so customers never see half-ready or empty features.

**What the user gets:** a focused product with only what works and matters at launch.

## Read first
- `docs/roadmap/plan-1-smaller-launch.md` section 2 (the "Switched off" table)
- `services/identity/src/application/feature-flag.service.ts` (`evaluate(flagKey, tenantId)`) and `services/identity/src/presentation/feature-flag.controller.ts` (`GET /flags/evaluate`, `GET /flags/:key`)
- The routes and menus for: feed (`apps/web-app/app/feed`), relationships and requirements (`apps/web-app/app/network/*`), member profiles, follow, directory and network search (`apps/web-public/app/in`, `apps/web-public/app/directory`, `apps/web-public/app/search`, `apps/web-public/app/board`), NFC ordering (`apps/web-app/app/dashboard/nfc`, the NFC section of the dashboard), calls (`apps/web-app/app/calls`), student plan, advanced analytics

## Files to change
- `packages/shared/src/feature-flags.ts` (new): the list of flag keys with their launch default, all **off**: `network_feed`, `network_relationships`, `network_requirements`, `network_profiles_directory`, `nfc_orders`, `request_a_call`, `student_plan`, `analytics_advanced`
- the identity flag service (defaults when no flag document exists = off)
- a small `useFeature(key)` hook in `apps/web-app` and a server helper for `apps/web-public`, both reading `/flags/evaluate`
- menus, routes and links in the three apps
- the services behind each feature: their routes answer 404 when the flag is off

## Steps
1. Create the flag list. Missing flag = off.
2. Web app: hide menu items, links and Home cards for flagged features. A direct visit to a flagged route shows the normal "page not found".
3. Public site: flagged routes return 404, are removed from the sitemap, and are not linked.
4. Services: each flagged feature's endpoints answer 404 when the flag is off for the caller's company (cache flag reads for 60 seconds). Keep the code and tests; tests switch the flag on explicitly.
5. The ops console can switch each flag on for one company (for testing with a pilot) or for everyone (after phase 2 task 01, only `super_admin`).

## Do not
- Do not delete any feature code, test or data.

## Done when
- With all flags off, a walk through every menu shows only launch features (screenshots).
- `curl http://localhost:4005/feed` (signed in) answers 404 with the flag off and works with it on.
- `/verify` passes and the endpoint check still passes.

## Proof to paste
- Screenshots of the menus, the curl output and the test output.
