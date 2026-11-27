# Phase 5, task 06: People and cards (J2, J5)

**Why:** journeys J2 (add people, they get cards) and J5 (someone leaves, nothing is lost) are the heart of "the company owns the identity".

**What the user gets:** one screen to add people, see every card's status, share or print cards, and handle someone leaving.

## Read first
- `docs/roadmap/design/People.reference.html`
- `apps/web-app/src/features/seats/` (seats, bulk import, bulk actions, offboarding, hand-over summary), `apps/web-app/src/features/cards/`, `apps/web-app/src/features/qr-codes/`, `apps/web-app/src/features/structure/`
- `packages/ui-kit/src/components/SeatsManagement.tsx`, `CardEditor.tsx`, `QrDownloadModal.tsx`

## Files to change
- the feature files above and their tests

## Steps
1. Page header "People and cards" with the purpose sentence; main action **Add person**; secondary "Import a spreadsheet".
2. Filters with counts: Everyone, Card live, Invite sent, Left the company.
3. Table: person (initials or photo, name, role), branch, card status (word), leads in 30 days. Selecting a person opens their card panel: preview, link, QR, Copy link, Download QR, Edit card, Print card, and "<name> left the company?".
4. Add person: name, role, branch, mobile, email; sends the invite by email (and WhatsApp after phase 6). Spreadsheet import keeps today's preview, error list and template download, in plain words.
5. Someone left: choose who takes over (or "the company"), show what moves (card link, open follow-ups, leads), confirm with the person's name in the button ("Record that Sameer left"). Afterwards show the hand-over summary.
6. Plain words everywhere: "card", not "seat".

## Done when
- J2 and J5 work in the browser on the dev stack, with screenshots of each step.
- `/verify` passes.

## Proof to paste
- Screenshots of the table, panel, add-person, import preview, someone-left flow and summary.
