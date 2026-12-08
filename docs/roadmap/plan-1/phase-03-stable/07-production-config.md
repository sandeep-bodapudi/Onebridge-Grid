# Phase 3, task 07: Production configuration gaps

**Why:** the review found settings that would break the live site even with perfect code:
- `scripts/lib/next-public-env.mjs` `SERVICES` lacks `analytics`, `graph` and `requirements`, so in production the browser would call `http://localhost:4011` and similar.
- `deploy/Caddyfile` `@admin` paths lack `/my-card` (and its service worker and manifest files) and `/calls`, so those pages go to the public site and show "not found".
- `apps/web-public/app/api/analytics/route.ts` posts to `ANALYTICS_SERVICE_URL` (default `localhost:4011`), which `docker-compose.yml` does not set for the `web-public` container, so visitor tracking is silently lost.
- `services/notifications/src/notifications.module.ts` (around line 106) silently uses fake SMS, WhatsApp and push senders in production when a key is missing.
- The ops console is not in `docker-compose.yml` or `deploy/Caddyfile` at all.

**What the user gets:** the deployed site behaves like the tested one.

## Files to change
- `scripts/lib/next-public-env.mjs`, `deploy/Caddyfile`, `scripts/single-server.mjs` (`ADMIN_PATHS`), `docker-compose.yml`, `.env.production.example`, `services/notifications/src/notifications.module.ts`, `deploy/DEPLOYMENT-GUIDE.md`, `deploy/RUNBOOK.md`

## Steps
1. Add every service the browser calls to `SERVICES`. Add a test that compares `SERVICES` with every `NEXT_PUBLIC_*_API_URL` used in `apps/*/src` and fails if one is missing.
2. Add `/my-card`, `/my-card/*`, `/my-card-sw.js`, `/my-card-manifest.json` and any other web-app route to `@admin` and `ADMIN_PATHS`. Remove `/calls` instead if task 04 switched it off. Add a test that compares the app's routes with the admin path list.
3. Set `ANALYTICS_SERVICE_URL: http://api:8080/analytics` for `web-public` in `docker-compose.yml`.
4. Notifications: in production, refuse to start if WhatsApp (needed for the lead loop) or email settings are missing, with a message naming the missing setting. SMS and push may stay optional, but then the channel is reported as "off" in the ops console, never faked.
5. Add the ops console: a Compose service, a Caddy site block on `ops.<domain>` (decide and record in `docs/decisions.md` as `D-OPS-CONSOLE-HOST`), reachable only with staff sign-in.
6. Update the deployment guide and runbook for every new setting.

## Done when
- The new tests pass, `docker compose config` is valid, and `/verify` passes.

## Proof to paste
- Test output and `docker compose config --services` (if Docker is installed; if not, say so).

## Also found (2026-12-08)

`deploy/build.mjs` builds only the services in `SERVICES`, so `analytics`, `graph` and `requirements` are not built in the production image, and the API would stop at start-up. Step 1 fixes it; add a test that every service `scripts/prod-api.mjs` loads is built.
