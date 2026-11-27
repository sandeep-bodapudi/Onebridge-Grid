# OneBridge Grid roadmap

**Written:** 2026-11-26, after the full product review of commit `f0483ac` (overall 4/10).
**Status:** approved by the founder on 2026-11-26. Plan 1 task files are in `plan-1/`. Antigravity starts with `/start-task`.

## The two plans

| Plan | What it is | When |
|---|---|---|
| [Plan 1: smaller launch](plan-1-smaller-launch.md) | A focused, clear product that a company understands in one minute: verified digital cards, a company website, and leads that reach the right person and stay with the company. New design, light theme first. | Now |
| [Plan 2: full product](plan-2-full-product.md) | The complete OneBridge Grid vision: the business network, buyer requirements, verified relationships, physical NFC cards, custom domains, more languages and native apps. | After Plan 1 is live and the switch-on conditions are met |

Plan 2 does not start until Plan 1 is live with real customers. Most Plan 2 code already exists. It stays in the codebase, switched off with feature flags, so nothing is thrown away.

## Product principles (approved by the founder)

Every phase, task and screen must respect these. Antigravity reads them from the rules file on every task.

1. **The company owns the identity.** Cards, links, QR codes and leads belong to the company. Employees hold them. When a person leaves, the card and the leads stay.
2. **Trust is the product.** Verified businesses (KYB, GST), a verified badge, no spam, no phone numbers or emails in public posts.
3. **India first.** INR, GST invoices, DPDP Act, Hindi, mobile first, WhatsApp-heavy users.
4. **Privacy by default.** No visitor tracking cookies, no personal data in logs or analytics, leads encrypted.
5. **Honest product.** Claim only what is built. Demo data only in demos. Never show made-up numbers to a customer.
6. **Brand rules.** Bridge Orange is a fill, never text. Motion only where it shows what changed.
7. **Cards are the gateway, not the whole product.** The bigger goal is business identity and relationships.

## Approved idea changes

| Idea | Where it goes |
|---|---|
| A. Launch smaller (cards, leads, company website, chat; network features switched off) | Plan 1 is built around it |
| B. Leads delivered on WhatsApp immediately, plus email and the dashboard | Plan 1, phase 6 |
| C. Simple lead follow-up: status, notes, reminders | Plan 1, phase 6 |
| D. Company website on the company's own domain | Plan 2, phase 2 (paid add-on) |
| E. More Indian languages (Marathi, Tamil, Telugu, Gujarati, Kannada) | Plan 2, phase 6 |
| F. Public pricing | Plan 1, phase 7 (paid plans only, as decided: no free plan) |

## How the documents will be split for Antigravity (after approval)

Not one long document. Each piece is small enough for one Antigravity task:

```
.agent/
  AGENTS.md                      existing project rules (kept, updated)
  rules/
    product-principles.md        the 7 principles above, as hard rules
    proof-of-done.md             what counts as "done" (real output, screenshots)
    design-system.md             the new design rules (light and dark)
  workflows/
    start-task.md                how to pick up and work on the next task
    verify.md                    the exact checks to run before saying "done"
    phase-gate.md                how to stop and hand over at the end of a phase
docs/roadmap/
  README.md                      this file
  plan-1-smaller-launch.md       the plan (this approval step)
  plan-2-full-product.md         the plan (this approval step)
  design/                        approved mockup sources (reference only)
  plan-1/
    README.md                    the task list with status, and the seven journeys
    phase-01-ground-rules/       one file per task: 01-...md, 02-...md
    phase-02-security/
    phase-03-stable/
    phase-04-design/
    phase-05-screens/
    phase-06-leads/
    phase-07-billing/
    phase-08-production/
    phase-09-launch/
    handover/                    hand-over notes and screenshots, written by Antigravity
  plan-2/                        written after Plan 1 is live
```

Every task file has the same shape:

1. **Why:** one or two sentences, in plain words.
2. **What the user gets:** what changes for a customer or employee.
3. **Files to change:** exact paths.
4. **Steps:** numbered and specific.
5. **Do not:** what must stay untouched.
6. **Done when:** the checks, with the exact commands to run and what their output must show.
7. **Proof to paste:** command output and screenshots that must go in the hand-over note.

## Why the proof rules matter

Earlier milestone reports said "Completed & Verified" while the app could not start, the admin build failed, and ops endpoints had no login check. So in this roadmap:

- A task is done only when its checks were run and their real output is pasted.
- Every phase ends with the production build and the running app, not only unit tests.
- Every phase ends with a hand-over note. Antigravity then stops until the founder (or Claude, on the founder's request) reviews it.
