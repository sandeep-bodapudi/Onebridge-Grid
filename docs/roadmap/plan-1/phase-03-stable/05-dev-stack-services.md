# Phase 3, task 05: Dev stack starts every launch service

**Why:** `pnpm dev` (`scripts/dev.mjs`) starts only identity, organization, cards, profiles, social, search, messaging, analytics, graph and requirements. Payments, notifications, media, moderation and calls are missing, so in development Billing, Notifications and uploads show "Failed to fetch", and nobody can test the real flows. The in-memory MongoDB also times out after 10 seconds on a busy machine.

**What the user gets:** nothing directly. Every launch flow can be tried locally before it ships.

## Read first
- `scripts/dev.mjs` (`PORTS`, the build list, the start order)
- `scripts/prod-api.mjs` (the production start order, which is correct)
- `scripts/lib/next-public-env.mjs`

## Files to change
- `scripts/dev.mjs`

## Steps
1. Start every service that `prod-api.mjs` starts, in the same order and with the same ports (payments 4010, notifications 4008, media 4012, moderation 4009, calls 4013).
2. Payments, SMS, WhatsApp and push use their fake adapters in development, with a clear log line ("Using the fake payment gateway (development only)").
3. Build the same list of services before starting.
4. Raise the in-memory MongoDB start timeout to 60 seconds and print a clear message if it still fails, suggesting a local MongoDB.
5. Print one line at the end listing every service and its port, and the two web addresses.
6. Keep the alternate ports (`WEB_APP_PORT`, `WEB_PUBLIC_PORT`). Never stop anything on port 3000.

## Done when
- `WEB_APP_PORT=3002 WEB_PUBLIC_PORT=3003 pnpm dev` starts everything; each service's `/healthz` answers 200.
- Billing, Notifications and a logo upload work in the browser on the dev stack.
- `/verify` passes.

## Proof to paste
- The start-up output, the `/healthz` results and screenshots.
