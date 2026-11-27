# Phase 6, task 05: Enquiry routing and hand-over of follow-ups (J5, J7)

**Why:** enquiries from the company website must reach a real person (J7), and when someone leaves, their open follow-ups must not be forgotten (J5).

**What the user gets:** website enquiries go to the right branch or person within a minute; the person who takes over gets the open follow-ups.

## Read first
- the company enquiry endpoint in `services/cards` (`company-profile.controller.ts`) and `apps/web-public/app/api/enquiry`
- the offboarding flow (`services/organization` offboarding and `services/cards` `internal-cards.controller.ts` `handover-leads`)
- `apps/web-app/src/features/company-page/` (enquiry settings, if any)

## Files to change
- the files above, the company website editor settings, tests

## Steps
1. Enquiry routing setting in the company website editor: "Send enquiries to" one person, a branch's people (the branch chosen on the form, or the branch QR the visitor came from), or "the owners and admins". Default: owners and admins.
2. An enquiry creates a lead owned by the routed person and triggers the same delivery as task 02.
3. When someone leaves, the hand-over moves their leads with open follow-ups to the person taking over, keeps the history and notes, and the hand-over summary lists them. The new owner gets one message listing what was handed over.
4. Tests for routing choices and for the hand-over of follow-ups.

## Done when
- J7 on the dev stack: an enquiry from the company website reaches the routed person within 60 seconds.
- J5: after recording that someone left, the replacement sees the open follow-ups in Leads.
- `/verify` passes.

## Proof to paste
- Screenshots and timings.
