# Milestone 7 (M7 Insight & Mobile) Implementation Report

**Date:** 2026-10-31  
**Milestone:** M7 Insight & Mobile (F23 Analytics Platform & F24 My Card PWA)  
**Status:** **Completed & Verified**  

---

## 1. Executive Summary

Milestone 7 delivers the core analytics and mobile PWA foundation for OneBridge Grid, implementing:
1. **F23 Analytics Platform:** An enterprise analytics ingestion pipeline and query service (`services/analytics`, port 4011), supporting automated bot filtering, zero-visitor-cookie daily salted session hashing, role-scoped aggregates (`owner`, `admin`, `branch_manager`, `employee`), atomic daily rollups, plan-based retention pruning, and an interactive admin analytics dashboard (`AnalyticsFeature.tsx`).
2. **F24 My Card PWA:** A standalone mobile Progressive Web Application (`apps/web-app/app/my-card/page.tsx`), with a strictly scoped service worker (`/my-card/`), sub-300ms vector SVG offline QR generator, non-extractable WebCrypto AES-256-GCM encrypted client storage, 50-lead offline queue with exponential backoff sync, batch lead synchronization (`POST /leads:sync`), in-context PWA installation flow, and statutory client security data wipe.

All changes strictly adhere to monorepo tenancy isolation, zero-PII telemetry invariants, and Span design tokens (`#F37021` Bridge Orange fill with Charcoal `#1B2A4A` text, Deep Orange `#A04E08` on light surfaces, touch targets $\ge 44\text{px}$).

---

## 2. Invariants & Architectural Rules Enforced

| Invariant / Rule | Implementation Mechanism | Verification Point |
|---|---|---|
| **Zero Visitor Cookies & Tracking** | Visitors receive zero tracking cookies. Visitor unique tracking uses daily salted HMAC-SHA256 (`HMAC-SHA256(IP + UserAgent, Salt_YYYY-MM-DD)`), rotating daily at UTC midnight. | `services/analytics/tests/analytics-ingestion.spec.ts` (8/8 passed) |
| **Zero Personal Data in Telemetry** | Raw visitor names, phones, and emails are never logged, dispatched in telemetry events, or stored in analytics collections. | `services/cards/tests/analytics-dispatch.spec.ts` (4/4 passed) |
| **Strict Multi-Tenancy Isolation** | All analytics raw events (`analytics_events`) and rollups (`analytics_daily_rollups`) are partitioned by `tenantId` via `TenantScopedRepository`. | `services/analytics/tests/analytics-isolation.spec.ts` (5/5 passed) |
| **Role-Scoped Query Access** | `owner`/`admin` see org-wide metrics; `branch_manager` sees own branch cards; `employee` is strictly restricted to assigned cards. | `services/analytics/tests/analytics-query.spec.ts` (10/10 passed) |
| **Scoped Service Worker** | Service worker registered strictly at `/my-card/`, ensuring zero interference with `/dashboard/*` or public visitor card pages (`/c/*`). | `apps/web-app/public/my-card-sw.js` (scope verified) |
| **Non-Extractable Encryption** | Offline leads in IndexedDB are encrypted at rest with non-extractable WebCrypto AES-GCM (`extractable: false`). Keys cannot be exported or viewed in devtools. | `apps/web-app/src/features/my-card/offline-store.spec.ts` (5/5 passed) |
| **Offline Queue Limit (50 leads)** | Queue rejects additions beyond 50 leads to prevent unbounded mobile storage exhaustion. | `apps/web-app/src/features/my-card/offline-store.spec.ts` (5/5 passed) |
| **Statutory Security Wipe** | Immediate, thorough wipe of all IndexedDB stores, CacheStorage, Service Worker, and local storage on offboarding, sign-out, plan lapse, or stale heartbeat (>14 days). | `apps/web-app/src/features/my-card/security-wipe.spec.ts` (7/7 passed) |
| **Sub-300ms Offline QR** | Mathematical vector SVG generator renders branded QR codes in under 300 ms without external network or canvas dependencies. | `apps/web-app/src/features/my-card/qr-offline-generator.spec.ts` (3/3 passed) |
| **Span Design Guidelines** | Bridge Orange (`#F37021`) as button fill with charcoal text; Deep Orange (`#A04E08`) on light; $\ge 44$ px touch targets. | `MyCardScreen.spec.tsx` and `AnalyticsFeature.spec.tsx` |

---

## 3. Verified Test Results & Quality Gates

### 3.1 Workspace Quality Gates
- **`pnpm lint`:** **0 errors, 0 warnings** across all monorepo packages.
- **`pnpm typecheck`:** **0 errors** across all 20 workspace packages (`tsc --noEmit`).

### 3.2 Unit & Integration Test Suites
- **`@onebridge/analytics`:** 3 test files, **23 passed (100%)**
  - `tests/analytics-isolation.spec.ts`: 5 passed
  - `tests/analytics-ingestion.spec.ts`: 8 passed
  - `tests/analytics-query.spec.ts`: 10 passed
- **`@onebridge/cards`:** 2 test files, **8 passed (100%)**
  - `tests/analytics-dispatch.spec.ts`: 4 passed
  - `tests/lead-sync.spec.ts`: 4 passed
- **`@onebridge/web-app`:** 5 test files, **23 passed (100%)**
  - `src/features/my-card/MyCardScreen.spec.tsx`: 4 passed
  - `src/features/analytics/AnalyticsFeature.spec.tsx`: 4 passed
  - `src/features/my-card/offline-store.spec.ts`: 5 passed
  - `src/features/my-card/qr-offline-generator.spec.ts`: 3 passed
  - `src/features/my-card/security-wipe.spec.ts`: 7 passed

**Total Milestone 7 Automated Tests:** **54 passed (100%)**

---

## 4. Feature Deep Dives

### 4.1 F23 Analytics Engine & Aggregation Pipeline
- **Service Scaffold:** Initialized `services/analytics` on port 4011 with NestJS architecture and OpenAPI contracts.
- **Bot Filtering:** Intercepts incoming events and automatically discards automated crawlers and preview probes using `@onebridge/shared/bot-detector.ts`.
- **Daily Salted Session Hashing:** Ingests IP and User-Agent headers, salting with daily rotating keys (`Salt_YYYY-MM-DD`). Allows counting unique visitors for the day without identifying or persisting user identifiers across days.
- **Daily Rollups:** Computes atomic increments on MongoDB collection `analytics_daily_rollups` for `views`, `uniqueVisitors`, `saves`, `leads`, `shares`, `qrScans`, `nfcTaps`, and granular source tags (`qr`, `nfc`, `direct`, `social`).
- **Role-Based Queries:** `AnalyticsQueryService` enforces role boundaries:
  - `owner` and `admin` query entire organization.
  - `branch_manager` queries all cards under their branch hierarchy.
  - `employee` is strictly restricted to their own assigned card ID.
- **Retention Cleaner:** Prunes raw event documents based on tenant subscription plan (`starter`: 90 days, `business`: 365 days, `enterprise`: 730 days) while preserving daily rollups for historical trend analysis.
- **Admin Dashboard:** `AnalyticsFeature.tsx` provides high-contrast KPI cards, date range selector (7d, 30d, 90d), channel breakdown visualizations, timeseries trend bars, and top-performing card leaderboards.

### 4.2 F24 My Card PWA & Mobile Identity Custodian
- **PWA Manifest & App Shell:** Defined `public/my-card-manifest.json` with `scope: "/my-card/"`, standalone display mode, and custom icons.
- **Scoped Service Worker:** `public/my-card-sw.js` precaches the application shell (`/my-card`, `/my-card-manifest.json`), manages an LRU cache capped at 60 profile images, intercepts offline requests, and provides push notification handling.
- **Vector Offline QR:** `qr-offline-generator.ts` generates complete SVG markup using pure offline algorithms in under 300 ms, dynamically colored with the card's brand palette.
- **Non-Extractable WebCrypto Store:** `crypto-store.ts` generates and stores a 256-bit AES-GCM CryptoKey marked `extractable: false` within IndexedDB (`OneBridgeMyCardDB`). Plaintext lead contact information never exists unencrypted on device storage.
- **Offline Sync Queue & Batch Endpoint:** `offline-sync-queue.ts` buffers up to 50 leads captured while offline. When connectivity is restored, the queue flushes items in batches to `POST /cards/leads:sync` with idempotency keys and exponential backoff retry.
- **Statutory Security Wipe:** `security-wipe.ts` executes a complete client data purge on employee offboarding, sign-out, subscription lapse, or stale device heartbeat (>14 days).

---

## 5. Artifacts and Commits

- **Task 1 (`4b2618b`):** OpenAPI & domain events contracts (`packages/api-contracts`, `analytics_events`, `analytics_daily_rollups`, `push_subscriptions`).
- **Task 2 (`3f69491`):** Scaffolded `services/analytics` (port 4011) with bot filtering, daily salted session hashing, `MongoAnalyticsStore`, `AnalyticsIngestionService`, and `POST /analytics/events` controller.
- **Task 3 (`41d0cbc`):** Role-scoped `AnalyticsQueryService`, timeseries, leaderboard, `RetentionCleaner`. 23/23 tests passed.
- **Task 4 (`edac79e`):** Visitor telemetry dispatch and `POST /leads:sync` batch endpoint in `services/cards`. 8/8 tests passed.
- **Task 5 (`237669a`):** PWA manifest `apps/web-app/public/my-card-manifest.json`, scoped service worker `apps/web-app/public/my-card-sw.js`, and sub-300ms offline SVG QR generator `qr-offline-generator.ts`.
- **Task 6 (`0baf210`):** WebCrypto non-extractable AES-GCM crypto store `crypto-store.ts`, `indexed-db.ts` (`OneBridgeMyCardDB`), and `offline-sync-queue.ts`.
- **Task 7 (`49fed1c`):** In-context install flow (`usePwaInstall.ts`), Web Push VAPID client (`web-push-client.ts`), statutory security wipe (`security-wipe.ts`), and unit test suite (`security-wipe.spec.ts`).
- **Task 8 (`fe6f4a5`):** Admin Analytics Dashboard (`AnalyticsFeature.tsx`, `apps/web-app/app/dashboard/analytics/page.tsx`, dashboard section wiring) & mobile-first My Card PWA Screen (`MyCardScreen.tsx`, `apps/web-app/app/my-card/page.tsx`, component tests). 23/23 tests passed.
- **Task 9:** Monorepo wiring (`scripts/dev.mjs`, `scripts/prod-api.mjs`), build artifact verification (`dist`), clean lint resolution (0 errors), clean typecheck (20 projects passed), decisions log update (`D-M7-INSIGHT-MOBILE`), and implementation verification report.

---

## 6. Conclusion

Milestone 7 (Insight & Mobile) is completely implemented, verified against all acceptance criteria, and fully integrated with zero quality gate regressions. The codebase is ready to proceed to the next milestone.
