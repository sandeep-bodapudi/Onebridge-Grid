# Phase 6 hand-over: The lead loop

## Summary

A lead now has a life: it arrives, the card holder is told on WhatsApp and email, it appears in a Leads screen where it can be called, noted, given a follow-up date and marked won or lost, and a reminder arrives when the follow-up is due. Enquiries from the company website go to a real person, and when someone leaves, their leads (with notes and follow-ups) move to the person taking over.

| Task | Status |
|---|---|
| 01 Lead status, notes, follow-up dates | Done |
| 06 Spam protection (Turnstile) on the forms | Done in code. Real Cloudflare keys are a founder task |
| 02 Leads on WhatsApp and email | Done with a fake WhatsApp sender. No real provider chosen yet |
| 03 Leads screen (+ My card "Mark contacted") | Done |
| 04 Reminders and morning summary | Done |
| 05 Enquiry routing and hand-over | Done (see limits) |

Branch `launch/phase-06-leads` (not merged).

## `/verify` (2026-12-09)

```text
pnpm install --frozen-lockfile : passed
pnpm lint                      : passed
pnpm typecheck                 : passed
pnpm test                      : passed in every package
pnpm -r run build              : passed (3 apps included)
pnpm check:endpoints           : passed (5 tests)
dev stack                      : all 15 services came up; demo seed ran
pnpm test:e2e                  : not re-run in this phase (see gaps)
```

## Proof on the dev stack (fake WhatsApp, console email)

- **J3, new lead to card holder**: WhatsApp "new_lead" sent 9, 13 and 16 ms after the lead was created (three leads). The phone number in the log is masked.
- **J7, website enquiry**: with "Owners and admins" chosen, an enquiry reached the owner's card and a WhatsApp went out in 16 ms (request itself took 132 ms).
- **Reminder**: a follow-up set 2 minutes ahead produced a `follow_up_reminder` WhatsApp within the 5-minute job cycle.
- **J5, hand-over**: moving a leaving person's card to a successor moved 4 leads to the successor; the hand-over summary now also counts open follow-ups (unit-tested: follow-up date, status and notes kept; one message to the new owner with counts only).
- Screenshots: `screens/p6-leads-*` and `p6-followup-set-light-1280.jpg`. Accessibility scan clean, no sideways scroll at 375.

## Old data

`scripts/migrate-lead-status.mjs` gives old leads a status (dry run by default, `--apply` to write). Run it once on real data before launch.

## What is not finished (honest list)

1. **No real WhatsApp provider.** Only the fake sender was exercised. WhatsApp retries (30 s, 2 min, 10 min) are in-process timers, lost if the server restarts; email is always sent as a fallback.
2. Turnstile real site and secret keys are not set (founder task). Production now refuses to start without the secret. The company enquiry form has no UI test of its own for the bot check.
3. Morning summary and reminders run on a 5-minute timer inside the cards service. Reminders and the summary are held between 9 pm and 9 am India time.
4. Enquiry routing: a branch sends to one named person, not to "all the branch's people". The default (nobody named) is a card held by an owner or admin.
5. The new Leads screen is English only (baselined for text lint); no Hindi. Reminder/summary emails and alerts do have Hindi text, for a native speaker to check.
6. The e2e suite, Lighthouse and the user test were not run this phase. The 2-minute reminder was seen in logs, not in the in-app bell.
7. Task 04 and 05 commit messages cite slightly wrong task filenames (`04-reminders.md`, `05-routing-and-handover.md` are right).

## Founder tasks

- Choose the WhatsApp provider and get templates `new_lead` and `follow_up_reminder` approved.
- Create the Cloudflare Turnstile keys.
- Run the status migration on real data.
