# Phase 5, task 08: My card for employees

**Why:** employees meet customers on the move. Their phone must show the card's QR instantly, even offline, and put new leads in front of them.

**What the user gets:** an employee opens My card, shows the QR, shares on WhatsApp, and sees new leads at the top with Call and WhatsApp buttons.

## Read first
- `docs/roadmap/design/MyCard.reference.html`
- `apps/web-app/app/my-card/page.tsx`, `apps/web-app/src/features/my-card/` (offline QR, encrypted offline lead store, sync queue, install prompt, security wipe)
- `apps/web-app/public/my-card-sw.js`, `my-card-manifest.json`

## Files to change
- the My card files above and their tests

## Steps
1. Rebuild the screen from the reference on the new design (light by default, dark follows the device). Replace the hard-coded `#F37021` and `#1B2A4A` colours with tokens.
2. Order: newest lead (Call, WhatsApp, Mark contacted), the QR with "It works without internet", the card link, Share on WhatsApp, Copy link. Bottom bar: My card, My leads, Messages, Profile.
3. Keep every offline and security behaviour that exists (encrypted lead store, 50-lead limit, sync, wipe on sign-out or when someone left).
4. "Add to home screen" prompt in plain words, shown once after the second visit.

## Done when
- The QR shows with the network switched off (browser dev tools, offline) in under 300 ms; screenshots online and offline.
- Existing My card tests pass and `/verify` passes.

## Proof to paste
- Screenshots and the offline timing.
