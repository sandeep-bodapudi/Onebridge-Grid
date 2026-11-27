# Phase 7, task 02: Public pricing page

**Why:** companies decide on price. The founder removed pricing from the landing page in October until it was ready.

**What the user gets:** a simple page that shows what each plan costs and includes, and what happens after paying.

## Read first
- `docs/roadmap/design/Landing.reference.html` (the plans section)
- task 01 (`D-PLAN-PRICES`)

## Files to change
- `apps/web-app/app/pricing/page.tsx` (new), the landing page plans section, `deploy/Caddyfile` and `scripts/single-server.mjs` admin paths (`/pricing`), tests

## Steps
1. Starter, Business (marked as the common choice only if the founder agrees), Enterprise ("Talk to us" with a contact form that creates a lead for OneBridge itself).
2. Monthly and yearly switch, prices in INR with the GST note, the people limit, and the differences in plain words. Data comes from the shared plan definitions, not typed into the page.
3. Short answers below: Can I change plans? What happens if a payment fails? Do you give GST invoices? How do I pay (UPI, card, net banking)?
4. The landing page plans section links here.

## Done when
- The page shows the founder's prices from the shared definitions, works at 375 px and 1280 px in both themes, and `/verify` passes.

## Proof to paste
- Screenshots.
