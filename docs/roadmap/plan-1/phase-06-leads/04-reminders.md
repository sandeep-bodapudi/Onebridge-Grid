# Phase 6, task 04: Reminders and daily summary

**Why:** idea C. A follow-up date is useless if nobody is reminded.

**What the user gets:** at the follow-up time, the lead's owner gets a WhatsApp and email reminder. Owners can choose a short morning summary.

## Read first
- task 01 (`followUpAt`), task 02 (sending through notifications)
- `services/notifications` quiet hours and preferences
- how scheduled jobs run today (search for existing cron or interval jobs, for example the calls expiry job and analytics retention)

## Files to change
- `services/cards` (a due-reminders job or an event), `services/notifications` (templates and sending), settings in the web app, tests

## Steps
1. A job runs every 5 minutes and finds leads whose `followUpAt` is due and not yet reminded; it emits `lead.follow_up_due` (ids only) and marks them reminded. It must be safe to run twice (idempotent) and safe with several server processes (a lock or atomic update).
2. Notifications sends the `follow_up_reminder` WhatsApp template and an email, respecting quiet hours (reminders at night move to 9:00 the next morning, India time).
3. Daily summary for owners and admins, **off by default**: at 9:00 India time, "6 new leads yesterday, 3 follow-ups due today", with a link. Only sent when there is something to say.
4. Settings, then Notifications: turn reminders and the summary on or off.
5. Tests: due reminder sent once; quiet hours; summary skipped when empty; preferences respected.

## Done when
- On the dev stack, a reminder set 2 minutes ahead arrives (fake WhatsApp log and console email) within 5 minutes.
- `/verify` passes.

## Proof to paste
- Logs of the reminder, test output.
