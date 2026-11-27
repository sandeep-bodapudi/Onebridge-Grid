# Phase 8, task 05: Staging, then production

**Why:** the product goes live first on a staging address for testing, then on the real domain.

**What the user gets:** OneBridge on its real address.

## Founder tasks first
The server (Ubuntu 22.04 or 24.04, 4 GB RAM or more), the domain, DNS access, and the filled `.env` on the server. The senior engineer or the founder runs the server commands; the agent prepares and checks.

## Read first
- `deploy/DEPLOYMENT-GUIDE.md` (end to end), `deploy/RUNBOOK.md`

## Steps
1. Staging on `staging.<domain>` with Razorpay test mode and the real email and WhatsApp providers.
2. Run journeys J1 to J7 on staging by hand (phase 9 task 01 automates them later), and `provider-smoke.mjs`.
3. Fix what fails, then deploy the same commit to production on the real domain with Razorpay live keys.
4. Production smoke test from the guide's section 9, with the founder's own company as the first real customer.
5. Tag the commit `launch-rc1`.

## Do not
- Never use real customer data on staging. Never point staging at the production database.

## Done when
- `https://<domain>/healthz` shows every service `ok`; J1 to J7 passed on staging; the production smoke test passed.

## Proof to paste
- `healthz` output from both, the journey checklist with results, screenshots.
