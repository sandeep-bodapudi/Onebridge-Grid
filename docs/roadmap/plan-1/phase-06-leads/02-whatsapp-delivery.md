# Phase 6, task 02: Leads delivered on WhatsApp and email (J3)

**Why:** idea B, approved by the founder. Indian salespeople live on WhatsApp. A lead must reach the right person within 60 seconds.

**What the user gets:** when a customer shares their details from a card or sends an enquiry, the card's holder gets a WhatsApp message and an email within a minute, plus an in-app alert.

## Founder task first
The founder chooses the WhatsApp Business API provider (for example MSG91, Gupshup, or Meta's Cloud API directly) and gets these message templates approved: `new_lead` (lead name, company, short message, link to the lead) and `follow_up_reminder`. **If the provider is not chosen yet, build against the provider interface with the fake adapter and mark the real-provider step Not done.**

## Read first
- `services/notifications/src/application/notification-event-subscriber.ts` (already subscribes to `lead.created`)
- `services/notifications/src/infrastructure/whatsapp-business.notifier.ts`, `msg91-sms.notifier.ts`, `dlt-templates.ts`
- `services/notifications/src/notifications.module.ts` (adapter choice; after phase 3 task 07 production refuses to fake WhatsApp)
- `packages/shared/src/email/` (email sender and templates)

## Files to change
- the notifications files above, the email templates, the notification preferences, tests

## Steps
1. On `lead.created`, look up the card holder's WhatsApp number and email through identity's internal contact lookup (never from the event). Send WhatsApp (approved template) and email (English or Hindi by the person's language), and create the in-app alert.
2. The message links to the lead in the app (`/leads/<id>`). It may include the lead's name and their short message (the person receiving it is allowed to see them), but personal details never go into logs.
3. If WhatsApp fails, email still goes; the failure is recorded in the delivery log and shown in the ops console. Retries with back-off, at most 3.
4. People can turn WhatsApp lead alerts off in their notification settings (email stays on for leads by default).
5. Measure delivery time from `lead.created` to the provider's accept response; log the duration (no personal data).
6. Tests with the fake adapter: delivery happens, retries happen, failure falls back to email, preferences are respected, no personal data in logs.

## Done when
- J3 on the dev stack: a share from the card produces the WhatsApp (fake adapter log) and the email (console sender) within 60 seconds, every time in 10 tries.
- `/verify` passes.

## Proof to paste
- The 10 timings, test output, and a screenshot of the in-app alert.
