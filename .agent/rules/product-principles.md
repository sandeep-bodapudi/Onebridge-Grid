---
trigger: always_on
---

# Product principles (approved by the founder, 2026-11-26)

Read these before every task. If a task seems to need breaking one of them, stop and ask the founder. Do not decide alone.

1. **The company owns the identity.** Cards, short links, QR codes and leads belong to the company. Employees hold them. When a person leaves, the card and every lead stay with the company. Never delete leads, card history or analytics when someone leaves.
2. **Trust is the product.** Business verification (GST and KYB), a verified badge, no spam. Public posts and profiles never show phone numbers or emails typed as text.
3. **India first.** INR, GST invoices, DPDP Act 2023, English and Hindi on every customer-facing screen, mobile first, WhatsApp is a primary channel. Indian number format (12,48,000).
4. **Privacy by default.** No tracking cookies for visitors. No personal data (names, phones, emails) in logs, analytics events, push payloads or URLs. Visitor phone and email are encrypted at rest.
5. **Honest product.** Show only real data. If data cannot load, say so and offer "Try again". Never show placeholder names, follower counts, percentages or "Active" states that were not loaded from the server. Never write "Completed" or "Verified" in a report unless the proof is pasted (see `proof-of-done.md`).
6. **Brand rules.** Bridge Orange `#F68713` is a fill, never text, with `#241A10` text on it. One orange button per screen, for the main action. Motion only to show what changed, and `prefers-reduced-motion` is respected.
7. **Cards are the gateway, not the whole product.** The launch is cards, leads, company website and chat. Network features (feed, relationships, requirements, directory, member profiles) stay switched off until the founder says otherwise.

## Scope of Plan 1

Work only on what the current task file says. The plan is in `docs/roadmap/plan-1-smaller-launch.md`; the task list is in `docs/roadmap/plan-1/README.md`. Never add a feature, page, setting or product idea that no task asks for. Write it in the hand-over note as a suggestion instead.

## Standing rules from the founder

- Work on a branch named `launch/phase-NN-<name>`, created from the latest `feat/vps-auth` (or the previous phase branch once it is merged). Push only to the `origin` remote. **Never push to `main`. Never push to the `onebridge` remote.**
- Never commit `.env` files, secrets, `vitest.noswc.config.ts`, `.claude/`, `.agents/`, `.superpowers/` or build output.
- Never stop or kill whatever runs on port 3000. Use the alternate ports (web app 3002, public site 3003) for your own dev server.
- Demo data only. Never use real customer data.
- Downloads of new tools or packages need a line in the hand-over note saying what and why.
- `.agent/AGENTS.md` still holds the architecture and data rules. They all still apply. Where it lists a build order, the roadmap replaces it.
