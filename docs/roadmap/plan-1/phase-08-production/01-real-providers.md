# Phase 8, task 01: Real providers

**Why:** until now every outside service used a fake adapter. Production needs the real ones, and must refuse to start without them.

**What the user gets:** real emails, real WhatsApp messages, real payments and Google sign-in.

## Founder tasks first
See `deploy/DEPLOYMENT-GUIDE.md` section 3: an SMTP provider with SPF, DKIM and DMARC on the domain; the WhatsApp Business API provider and approved templates (phase 6); Razorpay live keys and webhook secret; a Google OAuth client with the production origins. **Never paste keys into the chat or commit them.** They go into the server's `.env` only.

## Read first
- `.env.production.example`, `deploy/DEPLOYMENT-GUIDE.md`, `scripts/prod-api.mjs` (start-up checks), `assertNotFakeInProduction` uses in every service

## Files to change
- the provider adapters (only if a real API detail differs from what was built), `.env.production.example`, `deploy/DEPLOYMENT-GUIDE.md`, `tests/prod-api.spec.ts`

## Steps
1. Confirm each adapter against the provider's current API documentation (WhatsApp template send, SMTP, Razorpay subscriptions and webhooks, Google token verification). Fix differences, with tests using recorded responses.
2. Production refuses to start if any launch provider is fake or its settings are missing, naming the missing setting (`tests/prod-api.spec.ts` covers each).
3. A `scripts/provider-smoke.mjs` that, with the real `.env` on the server, sends one test email and one WhatsApp template to the founder's own number and email (given at run time, never stored), and creates and refunds a ₹1 Razorpay payment only if the founder runs it with `--payment`.

## Done when
- `tests/prod-api.spec.ts` covers every provider; `/verify` passes.
- After the founder fills the server `.env` (phase 8 task 05), `provider-smoke.mjs` succeeds (output pasted, with no keys in it).

## Proof to paste
- Test output; later the smoke output.

## Found by the start check (2026-12-08)

Payments refuses to start in production without `RAZORPAY_KEY_ID` and the other Razorpay settings, and `scripts/prod-api.mjs` does not list them. The pilot runs with billing off, so production must start without them while the `billing` flag is off, and must name them when it is on.
