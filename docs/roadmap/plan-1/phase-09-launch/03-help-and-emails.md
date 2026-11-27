# Phase 9, task 03: Help pages and emails

**Why:** clarity for everyone was the founder's top request. People need short answers inside the product, and emails that guide them.

**What the user gets:** a Help area with short how-to pages, and welcome and setup emails that tell people the next step.

## Files to change
- `apps/web-app/app/help/*` (new), `packages/shared/src/email/templates.ts`, tests

## Steps
1. Help pages, each under 300 words with one screenshot, in English and Hindi:
   getting started; adding people; sharing your card (QR, link, WhatsApp, printing the counter QR stand); following up leads; when someone leaves; business verification; plans and billing; privacy and your customers' data.
2. In-app links: each page header's purpose sentence can link to its help page ("How this works").
3. Emails (plain words, one main button each): welcome (next step: add your logo); card is live (with the link and QR); invite to claim a card; business verification result; setup not finished after 3 days (only if not finished; one reminder only).
4. A contact option on Help: email to support, and the owner's WhatsApp business number if the founder provides one.

## Done when
- Every help page and email exists in both languages, links work, and `/verify` passes.

## Proof to paste
- Screenshots of two help pages and two emails.
