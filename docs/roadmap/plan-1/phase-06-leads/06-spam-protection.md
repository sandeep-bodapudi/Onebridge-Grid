# Phase 6, task 06: Spam protection on the "share your details" form

**Why:** approved by the founder on 2026-12-08. The server can check for bots (Cloudflare Turnstile, `services/cards/src/application/turnstile-validator.ts`), but the card page never sends the check. Once leads go to WhatsApp, spam would reach customers' phones and cost money per message. Do this **before** task 02 (WhatsApp delivery).

**What the user gets:** real enquiries only; visitors normally see nothing extra.

## Founder task first
A free Cloudflare account, a Turnstile site for the domain, and its site key and secret key.

## Read first
- `packages/ui-kit/src/components/VisitorCard.tsx` (`turnstileToken`), `services/cards/src/application/shareback.service.ts`, `turnstile-validator.ts`, the company enquiry form and endpoint
- `docs/plans/pending-work.md`, item P7

## Files to change
- the forms above, `scripts/lib/next-public-env.mjs`, `.env.production.example`, cards start-up checks, tests

## Steps
1. Show the Turnstile widget on the share-back form and the company enquiry form (script loaded only on those pages) and send its token.
2. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` in the env template; production refuses to start without the secret.
3. Add one line about the check under the form's privacy notice.
4. If the check cannot load or fails, say so plainly and let the visitor retry. Rate limits stay.
5. Tests: no token is refused, a bad token is refused, a good token creates the lead (Cloudflare's published test keys; never a real call in unit tests).

## Done when
- Both forms work with the test keys on the dev stack, a request without a token is refused, and `/verify` passes.

## Proof to paste
- Screenshots of both forms and the test output.
