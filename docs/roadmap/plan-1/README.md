# Plan 1 task list (for Antigravity)

The plan itself: [../plan-1-smaller-launch.md](../plan-1-smaller-launch.md). Rules Antigravity follows on every task: `.agent/rules/`. Workflows: `/start-task`, `/verify`, `/phase-gate` in `.agent/workflows/`.

**How to work:** run `/start-task`. It takes the first "To do" task in the current phase. One task at a time, in order. At the end of a phase, run `/phase-gate` and stop until the founder approves.

**Status values:** To do, In progress, Done, Not done (with the reason in the hand-over note).

## Order of work (changed by the founder, 2026-12-08)

The pilot comes **before** payments. Pilot companies use the product free, so they do not need checkout, and prices are set after seeing how they use it.

Phases 1 to 6, then phase 8 (server), then phase 9 tasks 01 to 03, then the pilot (phase 9 task 04), then phase 7 (payments), then phase 9 task 05 (release).

For the pilot: billing stays switched off (flag `billing`), production must start without Razorpay keys while it is off, and journey J6 is tested after phase 7.

Claude Code now does the building here (Antigravity is no longer used). The rules, task files and phase gates stay the same.

## Phase 1: Ground rules (branch `launch/phase-01-ground-rules`)

| # | Task | Status |
|---|---|---|
| 00 | [Green baseline](phase-01-ground-rules/00-green-baseline.md) | Done |
| 01 | [Remove committed tool files](phase-01-ground-rules/01-remove-committed-tool-files.md) | Done |
| 02 | [CI builds and starts the real app](phase-01-ground-rules/02-ci-builds-and-starts-the-app.md) | In progress |
| 03 | [Automatic endpoint security check](phase-01-ground-rules/03-endpoint-security-check.md) | In progress |

## Phase 2: Security fixes (branch `launch/phase-02-security`)

| # | Task | Status |
|---|---|---|
| 06 | [Upgrade Next.js and vulnerable packages (do this first)](phase-02-security/06-upgrade-dependencies.md) | In progress |
| 01 | [Staff-only check on every ops endpoint](phase-02-security/01-staff-only-ops-endpoints.md) | In progress |
| 02 | [Company comes from the login, never from a header](phase-02-security/02-company-from-login.md) | In progress |
| 03 | [Fix the cross-site (CSRF) check](phase-02-security/03-fix-csrf-guard.md) | In progress |
| 04 | [Impersonation done properly](phase-02-security/04-impersonation.md) | In progress |
| 05 | [Remove the fake two-factor codes](phase-02-security/05-remove-fake-2fa-codes.md) | In progress |
| 07 | [Ops console: real staff sign-in](phase-02-security/07-ops-console-sign-in.md) | In progress |

## Phase 3: Stable and honest (branch `launch/phase-03-stable`)

| # | Task | Status |
|---|---|---|
| 01 | [Browser-safe shared package (fixes the admin build)](phase-03-stable/01-browser-safe-shared.md) | To do |
| 02 | [Fix Analytics](phase-03-stable/02-fix-analytics.md) | To do |
| 03 | [Remove all fake and placeholder data](phase-03-stable/03-remove-fake-data.md) | To do |
| 04 | [Switch off out-of-scope features](phase-03-stable/04-switch-off-out-of-scope.md) | To do |
| 05 | [Dev stack starts every launch service](phase-03-stable/05-dev-stack-services.md) | To do |
| 06 | [Fix failing tests, the type error and lint](phase-03-stable/06-green-checks.md) | To do |
| 07 | [Production configuration gaps](phase-03-stable/07-production-config.md) | To do |

## Phase 4: New design system (branch `launch/phase-04-design`)

| # | Task | Status |
|---|---|---|
| 01 | [Founder approval of the mockups](phase-04-design/01-mockup-approval.md) | To do |
| 02 | [Light and dark theme tokens](phase-04-design/02-theme-tokens.md) | To do |
| 03 | [Rebuild the shared components](phase-04-design/03-components.md) | To do |
| 04 | [Component gallery and contrast tests](phase-04-design/04-gallery-and-contrast.md) | To do |

## Phase 5: Rebuild the launch screens (branch `launch/phase-05-screens`)

| # | Task | Status |
|---|---|---|
| 01 | [Landing page](phase-05-screens/01-landing-page.md) | To do |
| 02 | [Visitor card page](phase-05-screens/02-visitor-card.md) | To do |
| 03 | [Public company website](phase-05-screens/03-company-website.md) | To do |
| 04 | [Sign-up and guided setup (J1)](phase-05-screens/04-signup-and-setup.md) | To do |
| 05 | [Admin app shell and Home](phase-05-screens/05-shell-and-home.md) | To do |
| 06 | [People and cards (J2, J5)](phase-05-screens/06-people-and-cards.md) | To do |
| 07 | [Company website editor, Messages, Settings](phase-05-screens/07-editor-messages-settings.md) | To do |
| 08 | [My card for employees](phase-05-screens/08-my-card.md) | To do |
| 09 | [Ops console in the new design](phase-05-screens/09-ops-console.md) | To do |
| 10 | [Plain words and Hindi pass](phase-05-screens/10-words-and-hindi.md) | To do |

## Phase 6: The lead loop (branch `launch/phase-06-leads`)

| # | Task | Status |
|---|---|---|
| 01 | [Lead status, notes and follow-up dates](phase-06-leads/01-lead-status-and-notes.md) | To do |
| 06 | [Spam protection on the share-your-details form](phase-06-leads/06-spam-protection.md) (before 02) | To do |
| 02 | [Leads delivered on WhatsApp and email](phase-06-leads/02-whatsapp-delivery.md) | To do |
| 03 | [Leads screen](phase-06-leads/03-leads-screen.md) | To do |
| 04 | [Reminders and daily summary](phase-06-leads/04-reminders.md) | To do |
| 05 | [Enquiry routing and hand-over of follow-ups (J5, J7)](phase-06-leads/05-routing-and-handover.md) | To do |

## Phase 7: Plans, pricing and billing (branch `launch/phase-07-billing`)

| # | Task | Status |
|---|---|---|
| 01 | [Plans and limits](phase-07-billing/01-plans-and-limits.md) | To do |
| 02 | [Public pricing page](phase-07-billing/02-pricing-page.md) | To do |
| 03 | [Razorpay checkout and renewals (J6)](phase-07-billing/03-razorpay.md) | To do |
| 04 | [GST invoices and the billing screen](phase-07-billing/04-invoices-and-billing-screen.md) | To do |

## Phase 8: Production and deployment (branch `launch/phase-08-production`)

| # | Task | Status |
|---|---|---|
| 01 | [Real providers](phase-08-production/01-real-providers.md) | To do |
| 02 | [Business verification at launch](phase-08-production/02-business-verification.md) | To do |
| 03 | [First Docker run](phase-08-production/03-docker-trial.md) | To do |
| 04 | [Backups, monitoring and error tracking](phase-08-production/04-backups-and-monitoring.md) | To do |
| 05 | [Staging, then production](phase-08-production/05-staging-and-production.md) | To do |

## Phase 9: Launch readiness (branch `launch/phase-09-launch`)

| # | Task | Status |
|---|---|---|
| 01 | [End-to-end journeys J1 to J7 in CI](phase-09-launch/01-e2e-journeys.md) | To do |
| 02 | [Accessibility and speed](phase-09-launch/02-accessibility-and-speed.md) | To do |
| 03 | [Help pages and emails](phase-09-launch/03-help-and-emails.md) | To do |
| 04 | [Pilot with 3 to 5 companies](phase-09-launch/04-pilot.md) | To do |
| 05 | [Merge and release](phase-09-launch/05-merge-and-release.md) | To do |

## The seven journeys (used by many tasks)

| # | Journey |
|---|---|
| J1 | Owner signs up, sets up the company, adds logo and colours; their own card is live in under 10 minutes |
| J2 | Owner adds people (one by one or a spreadsheet); they get an invite, claim the card, and it goes live |
| J3 | A customer scans a QR code, sees the card, saves the contact or shares details; the employee gets the lead on WhatsApp and email within 60 seconds |
| J4 | The employee marks the lead contacted, adds a note, sets a reminder, and gets the reminder |
| J5 | Someone leaves; the owner records it; the card shows the replacement or the company; every lead stays |
| J6 | The owner picks a plan, pays with Razorpay, and gets a GST invoice |
| J7 | A customer sends an enquiry from the company website; it reaches the right branch or person within 60 seconds |
