# Plan 1: the smaller launch

**Status:** approved by the founder on 2026-11-26. Nothing here is built yet. The Antigravity task files are in `docs/roadmap/plan-1/`.

---

## 1. The product in one minute

**What it is:** digital business cards for your whole company, with a company website, where every lead reaches the right person fast and stays with the company.

**Who it is for:** Indian companies with 10 to 500 people who meet customers face to face. Manufacturers, distributors, real-estate firms, service companies, dealers.

**What a company gets (the three promises):**

| Promise | What it means in practice |
|---|---|
| **Look professional and trusted** | Every employee gets a verified digital card in company colours, plus a company website. Customers open it by scanning a QR code or tapping a link. No app needed. |
| **Never miss a lead** | When a customer shares their details from a card, the employee gets it on WhatsApp and email within a minute. Leads have a status, notes and reminders, so nobody forgets to follow up. |
| **Keep every lead when people leave** | Cards and leads belong to the company. When someone leaves, their card points to the replacement and all their leads stay with the company. |

Every screen, email and sales page in Plan 1 must make these three promises obvious. If a feature does not serve one of them, it is not in Plan 1.

---

## 2. What is in and what is switched off

### In the launch

| Area | What is included |
|---|---|
| Sign-up and setup | Google or email sign-in, company setup, logo and colours, guided first card in under 10 minutes |
| People and cards | Add people one by one or from a spreadsheet, invites, card editor, QR code, share link, printable QR standee and card PDF |
| Visitor card page | The public card: save contact, call, WhatsApp, email, directions, share your details, chat |
| Company website | The public company page (products, services, work, team, branches, documents, enquiry form) and its editor |
| Leads | Lead inbox, instant delivery on WhatsApp and email, status, notes, reminders, follow-ups due today |
| Messages | Visitor chat to the person or the company inbox |
| Employee app (My card) | Show QR, share on WhatsApp, my leads, works offline |
| People leaving | Offboarding, card hand-over, lead hand-over summary |
| Plans and billing | Public pricing, Starter and Business plans (Enterprise: contact us), Razorpay payment, GST invoices |
| Business verification | Verified badge after GST and business check |
| Basic results | Card views, contacts saved, leads, per person |
| Ops console | For OneBridge staff only: business verification queue, company list, feature switches, with a proper staff login |

### Switched off for launch (code stays, turned off with feature flags)

| Area | Why it waits | Comes back in |
|---|---|---|
| Feed and posts | A feed with few users looks empty and hurts trust | Plan 2, phase 4 |
| Business relationships and endorsements | Needs many companies on the platform | Plan 2, phase 5 |
| Buyer requirements (RFQ) and the public board | Needs many suppliers to be useful | Plan 2, phase 6 |
| Member profiles, follow, directory and network search | Network features, same reason as the feed | Plan 2, phase 3 |
| Physical NFC card orders | Needs a print and delivery partner and operations | Plan 2, phase 1 |
| Request a call | Chat and WhatsApp cover it for launch | Plan 2, phase 8 |
| Student plan | Not part of the company product | Plan 2, phase 9 |
| Advanced analytics and leaderboards | Basic results are enough at launch | Plan 2, phase 7 |

"Switched off" means: hidden from every menu, page and email, its routes answer "not found", and its API endpoints refuse calls. Turning a feature back on is one switch in the ops console.

---

## 3. The journeys that must work end to end

The launch is ready only when all seven of these work in the real running app and have automated end-to-end tests in CI.

| # | Journey | Must take |
|---|---|---|
| J1 | Owner signs up, sets up the company, adds logo and colours, and their own card is live | Under 10 minutes |
| J2 | Owner adds people (one by one or a spreadsheet). They get an invite, claim the card, and it goes live | Under 2 minutes per person |
| J3 | A customer scans a QR code, sees the card, saves the contact or shares their details. The employee gets the lead on WhatsApp and email | Lead delivered within 60 seconds |
| J4 | The employee follows up: marks the lead contacted, adds a note, sets a reminder, and gets the reminder | Reminder on time |
| J5 | Someone leaves. The owner offboards them. Their card now shows the replacement or the company. All their leads stay | No lead lost |
| J6 | The owner picks a plan, pays with Razorpay, and gets a GST invoice | Invoice number is gap-free |
| J7 | A customer opens the company website and sends an enquiry. It reaches the right branch or person | Within 60 seconds |

---

## 4. The new design concept

The founder rejected the current look. Plan 1 replaces the whole design concept while keeping the brand colours.

### What changes

| Today | New concept |
|---|---|
| Dark everywhere; feels heavy, not professional | **Light theme by default**, dark theme as an option (follows the device, can be changed in settings) |
| Many menu items with internal words (seats, tenants, share-back, KYB) | **Five main areas** with plain names, and every page says what it is for in one line |
| Pages full of numbers and options with no "what do I do now" | **Home tells you the next step** and shows results in plain words |
| Emojis, mixed oranges, different looks per screen | One design system, the same everywhere, no emojis |

### Colours (same brand, new use)

| Role | Light theme | Dark theme |
|---|---|---|
| Page background | Warm Paper `#FAF7F2` | `#131213` |
| Surfaces (cards, panels) | White `#FFFFFF` | `#1B191A` |
| Lines and borders | Sand `#E9E1D3` | `#322E31` |
| Main text | Charcoal `#2B2728` | `#FAF7F2` |
| Secondary text | `#5E5758` | `#B9B1AC` |
| Main action (one per screen) | Bridge Orange `#F68713` fill with `#241A10` text | same |
| Links and the verified badge | Steel `#3B6AA0` | `#8DB4E2` |
| Success, warning, error | existing ui-kit tokens, always with an icon or word | same |

Orange stays a fill, never text. Only one orange button per screen, for the main action.

### How the admin app is organised

```
+----------------------+------------------------------------------------+
| OneBridge  [Acme v]  |  Home                                          |
|                      |  What needs your attention today               |
|  Home                |                                                |
|  People and cards    |  [ Next step: add your team  (Add people) ]    |
|  Leads           3   |                                                |
|  Company website     |  This week:  124 card views   18 contacts      |
|  Messages        1   |              saved   6 new leads               |
|                      |                                                |
|  ----------------    |  Follow-ups due today (3)        See all leads |
|  Settings            |  - Ravi Kumar, via Meera, 2 days ago   [Done]  |
|  Help                |  ...                                           |
+----------------------+------------------------------------------------+
```

- **Home:** the setup checklist until setup is done, then results this week, follow-ups due and newest leads.
- **People and cards:** everyone, their card, QR code, share link, print, invite status, offboarding.
- **Leads:** every lead, its status, who owns it, follow-ups due.
- **Company website:** edit, preview and share the public company page.
- **Messages:** chat with visitors.
- **Settings:** company and brand, branches, plan and billing, who can manage, business verification, history of changes.
- **Help:** short answers to "how do I", plus contact.

On a phone, the five main areas become a bottom bar.

### Plain words (used everywhere: screens, emails, help)

| Internal word | What customers see |
|---|---|
| Seat | Card (or "person's card") |
| Tenant | Company (never shown as "tenant") |
| Share-back | "Shared their details" |
| KYB | Business verification |
| Standee | Counter QR stand |
| Business ID | Business ID, with a one-line explanation the first time |
| Offboard | "Someone left" |

### Rules for every screen

1. A one-line sentence under the title: what this page does for you.
2. One main action, top right on desktop, bottom on phones.
3. Empty screens teach: what this is, why it matters, the one button to start.
4. Errors say what happened and how to fix it. No blame, no codes.
5. Real data only. If data cannot load, say so and offer "Try again". Never show placeholder numbers.
6. 44 px touch targets, visible keyboard focus, works at 375 px wide, reduced motion respected.
7. English and Hindi on every customer-facing screen.

### Approval step

Phase 4 starts with clickable mockups of the main screens in light and dark, on desktop and phone. Nothing is rebuilt until the founder approves them.

---

## 5. The phases

Each phase ends with a hand-over note (what changed, the proof, what is next). Antigravity then stops until the phase is reviewed. Sizes: S is a few tasks, M is about a week of agent work, L is more.

### Phase 1: Ground rules for Antigravity (S)

**Why:** earlier agents marked broken work as "verified". This phase makes that impossible.

- Add `.agent/rules/` (product principles, proof of done, design rules) and `.agent/workflows/` (verify, phase gate).
- CI must build all three apps for production, start the services, and check `/healthz`, not only run unit tests.
- Add an automatic check that calls every API endpoint **without logging in** and fails if any non-public endpoint answers. It also tries every company-scoped endpoint with **another company's** ID.
- Remove the 400 committed tool files (`.agents/`, `.claude/launch.json`) and ignore them.

**Done when:** CI fails on a deliberately broken build, on an unprotected endpoint, and on a cross-company read. It passes on a clean branch.

### Phase 2: Security fixes (M)

**Why:** the review found holes that would let anyone change other companies' data.

- One shared staff-only check on every `/ops` endpoint (identity, organization, payments, notifications, moderation), using staff roles from the verified login.
- Billing, invoices, print proofs and NFC chip endpoints take the company from the verified login, never from a header.
- Fix the cross-site (CSRF) check: a service key must be checked, not just present.
- Impersonation: staff-only, customer consent recorded, a proper token, a visible banner, and an audit entry.
- Student approval: staff only.
- Upgrade Next.js to a safe version in all three apps and fix the other high-severity dependency issues.
- Remove the `123456` and `000000` two-factor shortcut.
- Ops console: real staff sign-in, and every call carries the login.

**Done when:** the phase 1 security check passes for every endpoint, `pnpm audit --prod` shows no high or critical issues, and a manual test from outside (no login, wrong company) is refused everywhere.

### Phase 3: Stable and honest (M)

**Why:** the app must build, run and tell the truth before it gets a new look.

- Fix the admin app production build (browser code must not import server-only code from `@onebridge/shared`; add a browser-safe entry point).
- Fix Analytics (the screen and the server agree on the data shape), then fix its test so it uses the real shape.
- Remove all placeholder and fake data from screens: the feed profile panel, trending lists, and the billing "Active Starter" fallback. Show real data or an honest "could not load" message.
- Switch off every out-of-scope feature (section 2) with feature flags, including routes and API endpoints.
- The dev stack starts every service the launch needs (today payments, notifications and others are missing).
- Fix the 6 failing tests and the type error. Lint clean.
- Production gaps: routes for `/my-card` and `/calls` (or remove them), browser addresses for every API, the visitor tracking address, SMS, WhatsApp and push refuse to start without keys, and the ops console added to the deployment.

**Done when:** every check is green, the production builds pass, the app starts with one command, and a walk-through of every launch screen shows no errors and no fake data (with screenshots).

### Phase 4: New design system (M)

**Why:** the founder wants a new, professional, clear design, with light first.

1. Clickable mockups of: landing page, sign-up and setup, Home, People and cards, a person's card editor, Leads, Company website editor, the public card, the public company website, My card on a phone. Light and dark, desktop and phone. **Founder approval required before step 2.**
2. Design tokens for light and dark themes in `packages/ui-kit`, with a theme switch (device setting by default).
3. Rebuild the shared components (buttons, inputs, tables, lists, empty states, page header, navigation, dialogs, toasts) on the new tokens, with tests and contrast checks.
4. A design rules file for Antigravity: which component to use for what, and what is never allowed.

**Done when:** the founder approved the mockups, every component has light and dark versions that pass contrast checks, and a component gallery page shows them all.

### Phase 5: Rebuild the launch screens (L)

**Why:** the new design and the plain words, applied everywhere a customer looks.

- Public: landing page (the three promises, how it works in three steps, pricing link), the visitor card page, the company website, the share-details form, terms and privacy.
- Sign-up, sign-in and guided setup (J1), with the setup checklist on Home.
- The admin app with the five-area structure, plain words and the screen rules from section 4.
- My card for employees (phone first).
- The ops console in the same design system.
- Remove every emoji and every hard-coded colour.

**Done when:** journeys J1, J2 and J5 work in the browser in both themes at 375 px and 1280 px, with screenshots. Automated accessibility checks pass, and a first-time person can explain what the product does after one minute on the landing page (test with 3 people).

### Phase 6: The lead loop (M)

**Why:** "never miss a lead" is the promise customers pay for.

- **WhatsApp delivery:** a new lead goes to the card's owner on WhatsApp (approved message template) within 60 seconds, plus email and an in-app alert. If WhatsApp fails, email still arrives and the failure shows in the ops console.
- **Lead status:** new, contacted, won, lost. Owner, admin and the card's person can change it.
- **Notes and reminders:** add a note, set a follow-up date, and get a WhatsApp or email reminder on that day.
- **Follow-ups due:** a list on Home and in Leads.
- **Daily summary** for owners (optional, off by default): new leads and follow-ups due.
- Leads stay with the company when a person leaves; the hand-over moves open follow-ups to the replacement.

**Done when:** J3, J4 and J7 pass end to end with the WhatsApp and email providers in test mode, and delivery time is measured and under 60 seconds.

### Phase 7: Plans, pricing and billing (M)

**Why:** the product must earn money from day one. Paid plans only, as already decided (no free plan).

- Public pricing page: Starter and Business with clear limits, Enterprise as "contact us". The founder sets the prices.
- Plan limits enforced (people, cards, features) with clear "upgrade" messages.
- Razorpay checkout, renewals, failed payment handling (7-day grace, then the reduced mode already built).
- GST invoices with gap-free numbers, downloadable as PDF.
- Billing screen shows the real plan and status, or an honest error.

**Done when:** J6 passes with Razorpay in test mode, invoices are correct for intra-state and inter-state GST, and a lapsed plan behaves as designed.

### Phase 8: Production and deployment (M)

**Why:** nothing of this matters until it runs on the server.

- Business verification: GST check through a provider, or a staff review queue at launch (founder decision).
- Real providers: email (SMTP), WhatsApp Business API, Razorpay live, Google sign-in.
- First Docker trial on a local machine or the server, following `deploy/DEPLOYMENT-GUIDE.md`; fix whatever fails.
- Backups and restore tested, error tracking, uptime checks, log rotation.
- Deploy to the VPS on a staging domain, then production.

**Done when:** `https://<domain>/healthz` answers "ok" for every service, a full restore from backup was tested, and J1 to J7 pass on staging.

### Phase 9: Launch readiness (S to M)

- J1 to J7 as Playwright tests in CI, on every pull request.
- Accessibility (WCAG 2.1 AA) and speed checks (the card page loads in under 2 seconds on a 4G phone).
- Help pages: getting started, adding people, sharing cards, following up leads, when someone leaves, billing.
- Welcome and setup emails in plain words.
- Pilot with 3 to 5 real companies, a feedback list, and fixes.
- Merge to `main`, tag the release.

**Done when:** all of the above is true and the founder signs off the launch.

---

## 6. What the founder needs to do

| When | Task |
|---|---|
| Before phase 4 | Review and approve the design mockups |
| Before phase 6 | Choose a WhatsApp Business API provider (for example through MSG91, Gupshup or Meta directly) and get message templates approved |
| Before phase 7 | Set prices for Starter and Business, confirm the legal entity and GSTIN on invoices, open a Razorpay account |
| Before phase 8 | Server, domain, SMTP email with SPF, DKIM and DMARC, Google sign-in client, backup bucket. Decide: GST provider or staff review at launch |
| Phase 9 | Find 3 to 5 pilot companies |

---

## 7. How we know the launch worked

| Measure | Target |
|---|---|
| Time from sign-up to first live card | Under 10 minutes |
| Pilot companies with at least one lead in their first 2 weeks | 80% |
| Leads delivered on WhatsApp | Within 60 seconds |
| Security | No critical or high issues open; the automatic endpoint check passes |
| Public card page | Loads in under 2 seconds on 4G; accessibility score 95 or more |
| Clarity | 3 of 3 first-time visitors can explain the product after one minute on the landing page |
