# Phase 6, task 03: Leads screen (J4)

**Why:** the screen where follow-up actually happens.

**What the user gets:** a list with follow-ups due first, and a lead panel with Call, WhatsApp, status, a note and a reminder in one place.

## Read first
- `docs/roadmap/design/Leads.reference.html`
- `apps/web-app/src/features/leads/` (the current lead list)
- task 01 of this phase (the new endpoints)

## Files to change
- `apps/web-app/src/features/leads/`, `apps/web-app/src/api-client.ts`, the `/leads` route, tests

## Steps
1. Page header "Leads" with the purpose sentence from the reference.
2. Filters with counts: Follow up today, New, Contacted, Won, Lost (and Overdue when there are any). Owners and admins also get "Everyone's" or "Mine".
3. List rows: name and company, where it came from in plain words ("From Meera Iyer's card, Pune counter QR"), status word, follow-up date (today and overdue in bold).
4. Lead panel: who, when, their message, Call and WhatsApp buttons (open the phone's dialer and WhatsApp with the number), status buttons, notes with history, "Remind me" date and time, **Save follow-up** as the main action.
5. Marking Lost asks for a short reason (optional choices: price, no reply, bought elsewhere, other).
6. Phones: list, then the panel as a full screen.
7. My card (phase 5 task 08) shows the newest lead with Call, WhatsApp, Mark contacted, using the same endpoints.

## Done when
- J4 works in the browser: mark contacted, add a note, set a reminder (the reminder itself is task 04).
- Both themes, 375 px and 1280 px; `/verify` passes.

## Proof to paste
- Screenshots of the list, the panel, a lost reason, the phone view.
