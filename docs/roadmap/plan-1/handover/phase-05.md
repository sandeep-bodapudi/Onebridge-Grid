# Phase 5 hand-over: Rebuild the launch screens

## Summary

Every launch screen now uses the new design (light by default, dark optional): landing, visitor card, company website, sign-up and guided setup, the five-area app menu with Home, People and cards, Leads, Company website, Messages, Settings, Help, My card for employees, and the ops console. The old colour and emoji baseline is empty, so new screens cannot bring hard-coded colours back. Words like seat, tenant, KYB, offboard and standee no longer appear in text people read.

**One task is only partly done: task 10 (Hindi and text in the i18n layer).** See "What is not finished".

| Task | Status |
|---|---|
| 01 to 04 Landing, visitor card, company website, sign-up and setup | Done |
| 05 App shell and Home | Done |
| 06 People and cards, "left the company" flow | Done |
| 07 Website editor, Messages (three panes), Settings in one frame | Done |
| 08 My card | Done (no "Mark contacted" yet; it needs the Phase 6 lead status) |
| 09 Ops console | Done (see notes) |
| 10 Plain words, Hindi, lint | Partly done |

Branch `launch/phase-05-screens`.

## `/verify` (2026-12-09)

```text
pnpm install --frozen-lockfile : passed
pnpm lint                      : passed (0 errors; design baseline empty)
pnpm typecheck                 : passed
pnpm test                      : passed in every package
pnpm -r run build              : passed (web-app, web-public, admin-console included)
pnpm check:endpoints           : passed
dev stack /healthz             : 200 on all 15 services (4001 to 4015); /login 200
pnpm test:e2e                  : 12 passed (desktop and Pixel 7)
```

## Real problems found and fixed on the way

- **New pages would have been "not found" in production.** The production routing list (Caddyfile and single server) did not know /home, /people, /leads, /website and /help. Added, and the test now understands route groups.
- NFC order wizard could start with no card selected if cards loaded late (a flaky e2e failure). Fixed.
- Import of people failed because the browser and server disagreed on the file format. Fixed; headings like "Name" and "Mobile" are now understood.

## What is not finished (honest list)

1. **Text is not yet moved into the i18n layer for the whole app.** A lint rule now fails any *new* hard-coded screen text, but 121 older files are listed in `i18n-lint-baseline.json` and still have text in the markup. Moving them is a separate, large job.
2. **Hindi is not complete.** Landing, People, My card labels, onboarding and some others have Hindi; most screens are English only. All existing Hindi (473 lines) is listed in `handover/hindi-review.md` for a native speaker to check (founder task). I did not capture Hindi screenshots of three screens.
3. Dates and numbers were switched to Indian format in the screens that used the browser default; screens that format numbers in other ways were not all audited.
4. Ops console: checked in the browser only at the sign-in page. The signed-in ops pages are covered by unit tests, not by screenshots or an accessibility scan. Verification documents are not shown in the queue (the data does not include them yet). NFC orders and student review are hidden from the menu while off (set `NEXT_PUBLIC_OPS_FEATURES` to show them), but their pages still open by direct address.
5. Not done: Lighthouse scores and the 3-person user test. Messages with real conversations (customer pane, quick replies) is covered by unit tests but was not seen with real data. The website preview is a simplified picture, not the real page.
6. Employee "My leads" waits for Phase 6.

## Founder tasks

- Have a Hindi speaker read `handover/hindi-review.md`.
- Delete the old ~100 GB `.tmp/mongo-tmp` folder.
- Decide: should form fields have a darker border (today 1.4:1 contrast)?
- WhatsApp provider and Phase 2 questions are still open.

## Proof

Screenshots in `docs/roadmap/plan-1/handover/screens/` (`p5*`, `p6*`, `p7*`, `p8a-*`), 375 and 1280 px, light and dark. Accessibility scan (axe) clean on the screens walked. My card QR is drawn in the browser in about 1 ms and needs no network.
