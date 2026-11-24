# Milestone 8 (M8 Network Growth) Implementation Report

**Date:** 2026-11-24  
**Milestone:** M8 Network Growth (N05 Posts & Feed, N06 Verified Business Relationships & Endorsements, N07 Buyer Requirements & RFQ Matching)  
**Status:** **Completed & Verified**  

---

## 1. Executive Summary

Milestone 8 completes the business network growth layer for OneBridge Grid, delivering:
1. **N05 Posts & Feed Engine (`services/social`, port 4005):** Rich business post authoring (`update`, `product`, `project`, `hiring`, `event`, `certificate`), link previews and video embeds, activity drafts tray (`GET /me/post-drafts`), 24h edit window, 1-level threaded comments, and cursor-paginated feed with strict max-2 consecutive author clumping caps.
2. **N06 Verified Business Graph Service (`services/graph`, port 4014):** Bilateral relationship proposal and mutual confirmation lifecycle (`supplier_of`, `client_of`, `distributor_of`, `partner`, `contractor_for`) with automatic reciprocal reverse typing, KYB verified vs confirmed partner badging, same-owner anti-gaming detection ("Related company" badge), and receiver-approved professional endorsements without star ratings.
3. **N07 Buyer Requirements & RFQ Matching Service (`services/requirements`, port 4015):** Buyer RFQ composer with category taxonomy, delivery location, hidden budget protection (`hideFromSuppliers: true`), automated supplier directory matching, monthly response allowance quotas, direct N08 chat opening, and a public SEO requirements board (`/board/[city]/[industry]`).
4. **D-CONTACT Evasion Defense (`packages/shared/src/contact-detector.ts`):** High-precision detection of direct phone numbers (clean or obfuscated) and email patterns across all posts, comments, specifications, and RFQs, preventing direct disintermediation.
5. **Frontend Modules & Multi-Process Supervisors:** Complete UI suites in `apps/web-app` (`/feed`, `/network/relationships`, `/network/requirements`) and `apps/web-public` (`/board/[city]/[industry]`), with runners updated in `scripts/dev.mjs`, `scripts/prod-api.mjs`, and `scripts/single-server.mjs`.

---

## 2. Invariants & Architectural Rules Enforced

| Invariant / Rule | Implementation Mechanism | Verification Evidence |
|---|---|---|
| **D-CONTACT Defense** | Direct phone numbers (10 digits, +91, 0-prefix, spaced, dashed) and email formats are blocked from posts, comments, and RFQs with HTTP 400 Problem. | `packages/shared/tests/contact-detector.spec.ts` (3/3 passed)<br>`apps/web-app/src/features/feed/feed.spec.tsx` (4/4 passed) |
| **Act-As-Company Multi-Tenancy** | Company-authored posts, relationships, endorsements, and RFQs require authorized `owner` or `admin` roles via `X-Act-As-Company`. | `services/social/tests/posts.spec.ts`<br>`services/graph/tests/relationships.spec.ts` |
| **Anti-Gaming Same-Owner Guard** | Companies sharing the same Owner (`personId`) cannot confirm verified supplier/client relationships; strictly badged as "Related company". | `services/graph/tests/relationships.spec.ts`<br>`apps/web-app/src/features/relationships/relationships.spec.tsx` |
| **Hidden Budget Protection** | When buyer selects `hideFromSuppliers: true`, numeric budget values are omitted from all supplier APIs and feeds. | `services/requirements/tests/requirements.spec.ts`<br>`apps/web-app/src/features/requirements/requirements.spec.tsx` |
| **Feed Clumping Capping** | Feed query engine limits consecutive posts from any single company/author to at most 2 items. | `services/social/tests/feed.spec.ts` |
| **Atomic Response Quotas** | Supplier response allowance decrements atomically on quote submission with `$inc` to avoid parallel race condition overages. | `services/requirements/tests/quotes.spec.ts` |
| **Span Design Compliance** | Bridge Orange (`#F37021`) as button fill with Charcoal (`#1B2A4A`) text; minimum 44px touch targets; no orange text on light surfaces. | Verified across all newly created components |

---

## 3. Verified Quality Gates & Test Suites

- **Monorepo Typecheck (`pnpm typecheck`):** **0 errors** across all 23 packages.
- **Frontend M8 UI Test Suites:** **11 passed (100%)**
  - `apps/web-app/src/features/feed/feed.spec.tsx`: 4 passed
  - `apps/web-app/src/features/relationships/relationships.spec.tsx`: 3 passed
  - `apps/web-app/src/features/requirements/requirements.spec.tsx`: 4 passed
- **Backend Service Test Suites:**
  - `packages/shared`: contact detector & collection classification passed
  - `services/social`: posts, drafts, comments, and feed ranking passed
  - `services/graph`: relationship lifecycle, badging, and endorsements passed
  - `services/requirements`: RFQ matching, hidden budget, and quote responses passed

---

## 4. Service Catalogue & Process Runners

| Service | Port | Responsibilities |
|---|---|---|
| `services/social` | 4005 | Posts, comments, reactions, drafts, feed |
| `services/graph` | 4014 | Bilateral relationships, endorsements, same-owner detection |
| `services/requirements` | 4015 | Buyer RFQs, supplier directory matching, quote responses |
| `apps/web-app` | 3002 | `/feed`, `/network/relationships`, `/network/requirements` |
| `apps/web-public` | 3003 | `/board/[city]/[industry]` |

