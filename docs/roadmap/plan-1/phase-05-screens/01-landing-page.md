# Phase 5, task 01: Landing page

**Why:** the founder said the product is confusing ("what do I need to do and how does it help"). The landing page must explain it in one minute.

**What the user gets:** a first-time visitor understands what OneBridge does, how it works and why it helps, then sets up their company.

## Read first
- `docs/roadmap/design/Landing.reference.html` (the approved layout and words)
- `docs/roadmap/plan-1-smaller-launch.md` section 1 (the three promises)
- `apps/web-app/app/page.tsx` and `apps/web-app/src/landing/ScanToLead.tsx` (the current dark landing page)

## Files to change
- `apps/web-app/app/page.tsx`, `apps/web-app/src/landing/*`, and their tests

## Steps
1. Rebuild the page from the reference, with ui-kit components and tokens, in this order: header (OneBridge, How it works, Why companies use it, Pricing, Sign in, **Set up your company**), hero (the headline and the one-paragraph explanation, a card and new-lead illustration), how it works in three steps, the three promises, plans (link to the pricing page from phase 7; until then show Starter, Business, Enterprise with "Prices coming soon"), footer (Terms, Privacy, Contact).
2. The hero illustration may keep a light version of the scan-to-lead animation (`ScanToLead.tsx`) if it is restyled to the light theme and stays the page's only motion; reduced motion shows the end state.
3. Claim only what is built and switched on. No network, feed or RFQ claims.
4. English and Hindi copy.
5. Test with 3 people who have never seen it: after one minute, can they say what it does? Record their answers in the hand-over note (no names, just "Person 1: ...").

## Done when
- The page matches the reference at 375 px and 1280 px in light and dark, with no sideways scrolling.
- Lighthouse accessibility 95 or more and performance 90 or more (mobile).
- 3 of 3 test people can explain the product.
- `/verify` passes.

## Proof to paste
- Screenshots (4), Lighthouse scores, the three answers.
