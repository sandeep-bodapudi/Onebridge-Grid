# Phase 5, task 04: Sign-up and guided setup (J1)

**Why:** journey J1: an owner must get from sign-up to their own live card in under 10 minutes, without help.

**What the user gets:** a short, clear setup with one decision per step, and a checklist on Home that shows what is left.

## Read first
- `apps/web-app/app/signup/page.tsx`, `apps/web-app/app/login/page.tsx`, `apps/web-app/src/features/auth/`
- `apps/web-app/src/features/onboarding/OnboardingFlow.tsx` (the current 5-step setup)
- `docs/roadmap/design/Home.reference.html` (the setup checklist)

## Files to change
- the auth and onboarding feature files and their tests

## Steps
1. Sign-up and sign-in screens on the new design: Google first, then email with password and emailed code. Plain error messages.
2. Setup in short steps, each with one sentence saying why it matters:
   1. Company name, industry, city (required). GSTIN (optional now, needed for the verified badge).
   2. Logo and brand colour (with a live preview of a card and an automatic readable text colour).
   3. Your own card (name, role, phone, WhatsApp, email; photo optional), with a live preview.
   4. Done: "Your card is live" with its link, QR and "Share on WhatsApp".
3. Steps can be skipped and finished later; the Home checklist shows: logo and colours, your card, business verification, add your team, print your counter QR stand.
4. Time J1 with a stopwatch on the dev stack: sign-up to live card.

## Done when
- J1 takes under 10 minutes for a first-time person (record the time).
- Every step works at 375 px, in light and dark, in English and Hindi.
- `/verify` passes.

## Proof to paste
- Screenshots of each step, the timed run.
