# Plan 2: the full product

**Status:** draft for founder approval. Plan 2 starts only after Plan 1 is live with paying customers.

---

## 1. The full vision

OneBridge Grid becomes **the trusted business identity and relationship network for Indian companies**. Digital cards are the way in. Once companies are on the platform with verified identities, they can find each other, show who they really work with, post what they need, and trade with confidence.

| Layer | What it adds | Built on |
|---|---|---|
| 1. Identity (Plan 1) | Verified company, people, cards, company website, leads | |
| 2. Presence | Physical NFC cards, custom domains, more languages | Layer 1 |
| 3. Network | Member profiles, follow, directory, search, feed | Verified companies from layer 1 |
| 4. Trust graph | Confirmed business relationships, endorsements | The network |
| 5. Trade | Buyer requirements (RFQ), supplier matching, quotes | The trust graph |

Each layer is only switched on when the one below it is healthy. That keeps the promise in principle 2: trust is the product.

---

## 2. When to switch on the network (founder sets the numbers)

The network layers (phases 3 to 6) need enough companies to feel alive. Proposed conditions, to be confirmed by the founder:

| Condition | Proposed number |
|---|---|
| Paying companies | 50 |
| Live cards | 1,000 |
| Companies with business verification done | 30 |
| Owners or admins active every week | 60% |

Phases 1 and 2 (NFC cards, custom domains) do not need these numbers. They can start as soon as Plan 1 is stable.

---

## 3. The phases

Most of this code already exists from the earlier milestones, but the review found it is not ready. Every phase starts by bringing the existing code up to the Plan 1 standard: the security check, the proof rules, the new design and plain words. Then it is switched on.

Each phase ends with a hand-over note and a founder review, the same as Plan 1.

### Phase 1: Physical NFC and printed cards (M)

**What the customer gets:** order printed and NFC cards (PVC, bamboo, metal) in company design, approve a print proof, track delivery, and activate cards with one tap. Lost cards can be disabled.

**Existing code:** catalogue, orders, proofs, chip activation, ops fulfilment queue (milestone 5). Needs: the staff-only check on all ops endpoints, the company taken from the login, the new design (no emojis), and the real print PDF checked by a printer.

**Founder tasks:** choose a print and NFC partner, and a delivery partner (for example Shiprocket). Set prices.

**Done when:** a real order goes from checkout to delivered card, and tapping the card opens the right person's page.

### Phase 2: Company website on the company's own domain (M, idea D)

**What the customer gets:** their OneBridge company website on their own domain, for example `www.acme.in`, with automatic security certificates. A paid add-on.

**New work:** domain connection screen with DNS instructions in plain words, a DNS check, on-demand certificates through Caddy, a fallback when DNS breaks, and plan limits.

**Done when:** a test domain connects in under 15 minutes without help, and a broken DNS record shows a clear fix-it message.

### Phase 3: Member profiles, follow, directory and search (M)

**What the customer gets:** people and companies have public profiles, can follow each other, and can be found by industry and city. Directory pages bring visitors from Google.

**Existing code:** N01 profiles, N03 directory and search, N04 follow. Needs: the security and design pass, and honest empty states.

**Done when:** a buyer can find a verified supplier by city and industry, and the directory pages are indexed by search engines.

### Phase 4: Feed and posts (L)

**What the customer gets:** companies share updates (new products, projects, hiring, events, certificates). No spam: phone numbers and emails are blocked in posts, contacts happen through cards and chat.

**Existing code:** N05 posts, polls, reposts, comments, the 3-column feed. Needs: remove all hard-coded profile data, trending lists and numbers (they are fake today), moderation and reporting, the new design, and auto-drafted posts from company activity so the feed is not empty on day one.

**Done when:** every number in the feed is real, a post with a phone number is blocked with a clear message, and reported posts reach the moderation queue.

### Phase 5: Verified relationships and endorsements (M)

**What the customer gets:** companies show who they really work with ("supplier to", "client of", "distributor for"), confirmed by both sides. Endorsements are approved by the receiver. Two businesses verified on both sides get a stronger badge.

**Existing code:** N06 graph service. Needs: the security and design pass, and the same-owner check ("related company") tested.

**Done when:** a relationship shows only after both companies confirm, and one owner cannot endorse their own other company.

### Phase 6: Buyer requirements and supplier matching (L)

**What the customer gets:** a buyer posts what they need. Matching verified suppliers get it, send quotes, and chat. The buyer's identity and budget stay private until they choose.

**Existing code:** N07 requirements service, public board pages. Needs: the security and design pass, real matching quality checks, plan-based response limits, and moderation.

**Done when:** a real requirement reaches the right suppliers, quotes can be compared side by side, and the buyer stays anonymous until they reply.

### Phase 7: More Indian languages (M, idea E)

**What the customer gets:** card pages, company websites and visitor forms in Marathi, Tamil, Telugu, Gujarati and Kannada, after English and Hindi. The visitor picks, or the browser language is used.

**New work:** professional translations (not machine-only), number and date formats, fonts that render every script, and a check that no text is hard-coded.

**Done when:** every visitor-facing screen is complete in all seven languages, reviewed by a native speaker.

### Phase 8: Advanced results and request a call (M)

**What the customer gets:** results by branch, person and source (QR, NFC, link), a team leaderboard, export to spreadsheet. Visitors can request a call back at a time that suits them.

**Existing code:** F23 analytics, N11 calls. Needs: the Plan 1 standard pass.

**Done when:** numbers match the raw events, and a call request reaches the right person with a reminder.

### Phase 9: Student plan (S)

**What the customer gets:** verified students get a free personal card for networking.

**Existing code:** F27 (built 24 Nov). Needs: staff-only review (today any signed-in user can approve), the 30-day ID deletion tested, and the design pass.

### Phase 10: Native mobile apps (L)

**What the customer gets:** an Android app first (most Indian users), then iOS, for employees: card, NFC sharing, leads, reminders, chat, push alerts. This follows the original PRD decision: web and PWA first, native later.

**Done when:** the app is in the Play Store and passes the same seven journeys from Plan 1 on a phone.

---

## 4. Ideas for later (not approved, listed for a future discussion)

These are **not** part of the plan. They are written here so they are not forgotten. Each needs the founder's approval before any work.

| Idea | Why it might help |
|---|---|
| Lead export and CRM connections (Zoho, HubSpot, Google Sheets) | Many companies already track sales somewhere else |
| Accounting connection (Tally) | GST invoices and customers in the books |
| Team plan for dealers and distributors (one brand, many independent shops) | A common structure in Indian manufacturing |

---

## 5. Order and timing

```
Plan 1 live
   |
   +--> Phase 1  NFC and printed cards      (can start right away)
   +--> Phase 2  Custom domains             (can start right away)
   +--> Phase 7  More languages             (can start right away)
   |
   (switch-on numbers reached)
   |
   +--> Phase 3  Profiles, directory, search
          +--> Phase 4  Feed and posts
          +--> Phase 5  Relationships
                 +--> Phase 6  Buyer requirements
   |
   +--> Phase 8  Advanced results, calls     (any time after Plan 1)
   +--> Phase 9  Student plan                (founder decides when)
   +--> Phase 10 Native apps                 (after the network is live)
```
