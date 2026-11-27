# Phase 5, task 02: Visitor card page

**Why:** this is the page a customer sees after scanning. It is the product's first impression and the start of every lead (journey J3).

**What the user gets:** a customer sees a trustworthy, verified card in the company's colours, saves the contact in one tap, and can share their details in under 30 seconds.

## Read first
- `docs/roadmap/design/Card.reference.html`
- `packages/ui-kit/src/components/VisitorCard.tsx`, `visitor-card-templates.ts`
- `apps/web-public/app/c/[org]/[person]/page.tsx`, `VisitorCardClient.tsx`, `vcard/`
- the tests in `apps/web-public/tests/` (keep every test id and accessible name they use)

## Files to change
- `packages/ui-kit/src/components/VisitorCard.tsx` and its tests
- the web-public card route files

## Steps
1. Match the reference: company band in the company's brand colour (text colour chosen for contrast automatically), logo, person, role and branch, verified badge, **Save contact** as the one orange button, then Call, WhatsApp, Email, Directions, then "Share your details with <first name>" (name, mobile, optional email and message, consent checkbox with the privacy notice link), then a link to the company website.
2. The card page has no menus, no sign-in prompts and no tracking cookies. It loads in under 2 seconds on 4G (budget check in CI: `pnpm check:budgets`).
3. English and Hindi, with the language switch on the card.
4. States: card not found, card inactive (neutral page with no personal data), company plan lapsed (basic card only), sending, sent ("Meera will get your details now"), offline error.
5. Light theme only for the visitor (brand colours decide the band); respect reduced motion.

## Done when
- The page matches the reference at 375 px; every state has a screenshot.
- `pnpm check:budgets` passes; web-public tests pass; `/verify` passes.

## Proof to paste
- Screenshots of every state, the budget check output.
