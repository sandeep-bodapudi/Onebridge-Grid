# Milestone 7 (Insight & Mobile) Implementation Plan: F23 Analytics Engine & F24 My Card PWA

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Milestone 7 (Insight & Mobile) covering **F23 (Analytics Engine & Dashboards)** and **F24 (My Card PWA)**: non-blocking batch event ingestion, bot filtering, role-scoped analytics aggregations (Employee vs Branch Manager vs Admin), retention by plan tier, scoped PWA service worker under `/my-card`, offline QR rendering in $< 300$ ms, WebCrypto AES-GCM encrypted 50-lead IndexedDB store, offline lead sync queue with idempotency keys, Web Push subscription integration, and security cache wipe triggers.

**Architecture:**
1. **API Contracts & Events (`packages/api-contracts`):** OpenAPI 3.1 endpoints for batch ingestion (`POST /analytics/events`), summary/timeseries/leaderboard queries, manual lead batch sync (`POST /leads:sync`), and push subscriptions.
2. **Analytics Ingestion & Query Engine (`services/analytics`, port 4011):** High-throughput, fail-safe ingestion pipeline; bot detection; daily rotating salted session hashes; MongoDB `analytics_events` raw collection with retention TTL and `analytics_daily_rollups` aggregation read model behind the `AnalyticsStore` interface.
3. **Visitor Page & Short Link Telemetry (`services/cards`, `apps/web-public`):** Automatic client/server telemetry dispatch (`card_viewed`, `qr_scanned`, `nfc_tapped`, `contact_saved`, `cta_clicked`, `shareback_submitted`) wrapped in non-blocking try/catch safeguards.
4. **Scoped PWA & Service Worker (`apps/web-app/app/my-card`):** Single OneBridge manifest (`start_url: /my-card?source=pwa`, scope: `/my-card/`), precached application shell, offline QR SVG generator, and image LRU caching.
5. **Encrypted Offline Lead Store & Sync Queue (`apps/web-app/src/features/my-card`):** Non-extractable WebCrypto AES-GCM key encrypting visitor phone/email in IndexedDB; write queue flushing upon reconnect with exponential backoff and idempotency keys.
6. **Web Push & In-Context Promotion (`apps/web-app`):** Web Push subscription integration with M6 VAPID backend; custom install banners (Android/Chromium after 1st share, iOS Add to Home Screen visual guide); remote/local security wipe triggers.
7. **Role-Scoped Dashboards & UI (`apps/web-app`):** Admin analytics dashboard with 7/30/90-day trends and employee leaderboard; mobile-first My Card PWA screen with hero QR in an arch frame, share row, stat tiles, and recent leads list.

**Tech Stack:** TypeScript strict mode, NestJS, MongoDB (`TenantScopedRepository`), WebCrypto API, IndexedDB, Service Worker API, Next.js 14, Tailwind with `ui-kit` Span design tokens, Vitest.

**Spec:**
- `docs/onebridge-spec-pack/docs/features/F23-analytics.md`
- `docs/onebridge-spec-pack/docs/features/F24-my-card-pwa.md`
- `docs/onebridge-spec-pack/docs/features/F13-shareback-leads.md`
- `docs/onebridge-spec-pack/docs/features/F22-notifications.md`
- `docs/plans/features-implementation-handoff.md` Section 7
- `.agent/AGENTS.md` Sections 3 & 4

---

## Global Constraints & Non-Negotiable Rules

1. **Zero Visitor Tracking Cookies & Zero PII:** External visitor analytics **must not set cookies**. Daily session deduplication must use a rotating SHA-256 hash of `(IP + UserAgent + UTC_Date + ServerSalt)`. Event names, parameters, and metadata must **never contain personal data** (names, phones, emails).
2. **Fail-Safe Ingestion:** Analytics ingestion failure, network timeout, or pipeline downtime **must never break visitor card page loads or short-link redirects**. All telemetry calls must be asynchronous and bounded by a 1-second timeout.
3. **Role-Scoped Data Access:**
   - Employee role: Strictly restricted to their own `cardId` / `seatId`.
   - Branch Manager: Restricted to cards assigned to their specific branch.
   - Company Owner / Admin: Organization-wide totals and employee leaderboards.
   - Cross-tenant queries throw `TenantIsolationError`.
4. **Data Retention by Plan Tier:** Starter = 90 days, Business = 365 days, Enterprise = 730 days. Expired raw events are purged via MongoDB TTL indices / retention cleanups.
5. **Strict PWA Scope Boundary:** PWA manifest and service worker must be scoped strictly to `/my-card/`. Public visitor cards and company admin dashboard screens **must never be touched or cached by the service worker**.
6. **Offline QR Latency Budget:** Offline QR code generation from cached card parameters must render on the device screen within **300 ms** after shell load.
7. **Encrypted Client-Side Storage:** Leads cached on the device (maximum 50 leads) must have phone and email encrypted at rest in IndexedDB using a **non-extractable WebCrypto AES-GCM key**.
8. **Statutory Security Cache Wipe:** All cached cards, leads, cryptographic keys, and IndexedDB stores must be immediately purged on:
   - User logout.
   - Session revocation / membership deletion.
   - Seat offboarding.
   - Plan lapse.
   - 14 consecutive days without successful server sync.
9. **Span Design System:** Dark canvas (`#131213`), Bridge Orange (`#F37021`) as button fill with charcoal text only, Deep Orange (`#A04E08`) for text/icons on light surfaces, minimum 44px touch targets.

---

## Review Focus (Edge Cases & Failure Modes)

1. **Short-Link Redirect Degradation on Analytics Outage:** If `services/analytics` crashes or slows down under high traffic, visiting a short link `/r/:code` or scanning a QR code must still resolve instantly. Telemetry dispatch must be fire-and-forget without blocking HTTP redirects.
2. **Offline Lead Replay Duplication:** An employee captures 5 leads offline during a trade show. When connection resumes, flaky network triggers 3 sync retries. The server `POST /leads:sync` endpoint must use `idempotencyKey` per lead to ensure zero duplicate leads are inserted.
3. **IndexedDB Key Extraction Risk:** A malicious browser extension or script attempts to dump cached visitor leads from IndexedDB. Phone and email fields must be stored as AES-256-GCM ciphertexts, and the encryption key generated via `crypto.subtle.generateKey` must specify `extractable: false`.
4. **Cross-Tenant Leaderboard Information Leak:** A Branch Manager crafts a query for `GET /analytics/leaderboard` specifying another branch or company ID. The query engine must enforce branch/tenant boundaries and reject unauthorized access with 403 Forbidden.
5. **Stale Service Worker Locking Out App Updates:** A service worker update must not abruptly disrupt an active user session. The update must wait in the background, displaying an accessible "Update available" toast that reloads only upon user consent or next cold start.

---

## Task Decomposition

### Task 1: API Contracts & Events Catalogue Update

**Files:**
- Modify: `packages/api-contracts/openapi.yaml`
- Modify: `packages/api-contracts/events.yaml`
- Modify: `packages/api-contracts/src/index.ts`
- Modify: `packages/shared/src/mongo/collection-registry.ts`
- Test: `packages/api-contracts/tests/contracts.spec.ts`

- [ ] Step 1: Add OpenAPI 3.1 definitions for Analytics:
  - `POST /analytics/events`: Batch ingestion endpoint accepting an array of events (up to 100), returning `{ ingested: number, failed: number }`.
  - `GET /analytics/summary`: Query parameters `cardId?`, `branchId?`, `period` (`7d`, `30d`, `90d`), returning aggregated counts for views, saves, leads, shares, and source breakdown.
  - `GET /analytics/timeseries`: Query parameters `period`, `interval` (`day`), returning chronological metric points.
  - `GET /analytics/leaderboard`: Admin-only endpoint returning ranked card performers.
  - `POST /leads:sync`: Lead batch upload endpoint on cards accepting `{ items: Array<{ idempotencyKey: string, cardId: string, name: string, phone: string, email?: string, company?: string, note?: string, capturedAt: string }> }`.
  - `POST /push-subscriptions`: Endpoint accepting Web Push subscription payload `{ endpoint, keys: { p256dh, auth } }`.
- [ ] Step 2: Register domain events in `events.yaml`:
  - `analytics.event_recorded`: `eventId`, `tenantId`, `cardId`, `eventType`, `occurredAt`.
  - `lead.synced`: `tenantId`, `cardId`, `leadId`, `idempotencyKey`, `syncedAt`.
- [ ] Step 3: Register collections in `packages/shared/src/mongo/collection-registry.ts`:
  - `analytics_events` (tenant-scoped)
  - `analytics_daily_rollups` (tenant-scoped)
  - `push_subscriptions` (global)
- [ ] Step 4: Run `pnpm contracts:gen` and export generated TypeScript interfaces.
- [ ] Step 5: Run contract verification test `pnpm --filter @onebridge/api-contracts test` and typecheck.
- [ ] Step 6: Commit changes: `feat(api-contracts): define M7 analytics, PWA lead sync, and push subscription contracts`.

---

### Task 2: Analytics Scaffolding & High-Throughput Ingestion Engine

**Files:**
- Create: `services/analytics/tsconfig.json`
- Create: `services/analytics/vitest.config.ts`
- Create: `services/analytics/src/config/env.ts`
- Create: `services/analytics/src/domain/analytics-event.ts`
- Create: `services/analytics/src/domain/analytics-store.interface.ts`
- Create: `services/analytics/src/infrastructure/mongo-analytics-store.ts`
- Create: `services/analytics/src/application/analytics-ingestion.service.ts`
- Create: `services/analytics/src/presentation/analytics-ingestion.controller.ts`
- Create: `services/analytics/src/analytics.module.ts`
- Create: `services/analytics/src/app.ts`
- Create: `services/analytics/src/main.ts`
- Create: `services/analytics/src/index.ts`
- Test: `services/analytics/tests/analytics-ingestion.spec.ts`

- [ ] Step 1: Scaffold `services/analytics` with standard NestJS configuration, dev port 4011, and shared environment secret resolvers (`resolveSecret`, `resolveEncryptionKey`).
- [ ] Step 2: Define `AnalyticsEvent` domain entity with allowed event types: `card_viewed`, `qr_scanned`, `nfc_tapped`, `contact_saved`, `cta_clicked`, `doc_downloaded`, `link_clicked`, `shareback_submitted`.
- [ ] Step 3: Implement bot filtering utility `isBotUserAgent(ua: string): boolean` matching search crawlers and preview bots.
- [ ] Step 4: Implement daily rotating salted session hasher `computeDailySessionHash(ip: string, userAgent: string, dateStr: string, salt: string): string` to prevent tracking across days while allowing intra-day deduplication.
- [ ] Step 5: Implement `MongoAnalyticsStore`:
  - Raw event insertion with atomic batch write into `analytics_events`.
  - Daily rollup upsert via MongoDB `$inc` on `analytics_daily_rollups` with composite key `{ tenantId, cardId, date, eventType, sourceTag, deviceType }`.
  - Retention TTL index support on `occurredAt`.
- [ ] Step 6: Implement `AnalyticsIngestionService.ingestBatch`:
  - Enforces max batch size (100 events).
  - Filters bots.
  - Deduplicates intra-day views by session hash.
  - Updates rollups asynchronously.
- [ ] Step 7: Expose `POST /analytics/events` via `AnalyticsIngestionController` with rate-limiting and correlation ID logging.
- [ ] Step 8: Write unit/integration tests in `tests/analytics-ingestion.spec.ts` proving batch ingestion, bot exclusion, and daily rollup accuracy.
- [ ] Step 9: Commit changes: `feat(analytics): implement high-throughput batch ingestion engine and daily rollups`.

---

### Task 3: Role-Scoped Query Engine & Retention Cleaner

**Files:**
- Create: `services/analytics/src/application/analytics-query.service.ts`
- Create: `services/analytics/src/presentation/analytics-query.controller.ts`
- Create: `services/analytics/src/application/retention-cleaner.ts`
- Modify: `services/analytics/src/analytics.module.ts`
- Test: `services/analytics/tests/analytics-query.spec.ts`
- Test: `services/analytics/tests/analytics-isolation.spec.ts`

- [ ] Step 1: Implement `AnalyticsQueryService`:
  - `getSummary(tenantId, scope, period)`: Aggregates total views, unique visitors, contact saves, leads, shares, and source tags (`qr`, `nfc`, `direct`, `social`).
  - `getTimeseries(tenantId, scope, period, interval)`: Generates continuous date buckets filling missing days with zeroes.
  - `getLeaderboard(tenantId, branchId, limit)`: Ranks cards by performance scores.
- [ ] Step 2: Enforce role-scoping:
  - Role `member`: Automatically locks `cardId` to the caller's assigned seat card; rejects queries for other cards with 403 Forbidden.
  - Role `branch_manager`: Automatically locks queries to `branchId`; rejects cross-branch queries with 403 Forbidden.
  - Role `owner` / `admin`: Full tenant visibility.
- [ ] Step 3: Implement `RetentionCleaner` evaluating plan retention bounds:
  - Starter: purges raw events older than 90 days.
  - Business: purges raw events older than 365 days.
  - Enterprise: purges raw events older than 730 days.
  - Retains daily rollups for multi-year historical comparison.
- [ ] Step 4: Expose endpoints in `AnalyticsQueryController` (`/analytics/summary`, `/analytics/timeseries`, `/analytics/leaderboard`).
- [ ] Step 5: Author cross-tenant isolation suite `tests/analytics-isolation.spec.ts` proving Tenant B cannot query Tenant A's metrics or leaderboard.
- [ ] Step 6: Run tests and typecheck: `pnpm --filter @onebridge/analytics test`.
- [ ] Step 7: Commit changes: `feat(analytics): implement role-scoped query engine, leaderboard, and retention cleaner`.

---

### Task 4: Public Visitor Telemetry Dispatch & Lead Batch Sync

**Files:**
- Modify: `services/cards/src/presentation/visitor-card.controller.ts`
- Modify: `services/cards/src/presentation/lead.controller.ts`
- Modify: `services/cards/src/application/lead.service.ts`
- Modify: `services/cards/src/cards.module.ts`
- Modify: `apps/web-public/app/[slug]/page.tsx`
- Test: `services/cards/tests/analytics-dispatch.spec.ts`
- Test: `services/cards/tests/lead-sync.spec.ts`

- [ ] Step 1: Implement `AnalyticsClient` in `services/cards` dispatching fire-and-forget events to `services/analytics` with 1-second timeout and error absorption.
- [ ] Step 2: Wire telemetry in `VisitorCardController`:
  - `GET /r/:code`: Dispatches `qr_scanned` or `nfc_tapped` based on `?src=nfc|qr` parameter.
  - `GET /vcard/:id`: Dispatches `contact_saved`.
- [ ] Step 3: In `apps/web-public/app/[slug]/page.tsx`, add client beacon/fetch dispatch on component mount (`card_viewed`) and CTA clicks (`cta_clicked`, `shareback_submitted`).
- [ ] Step 4: Implement `POST /leads:sync` in `LeadController`:
  - Accepts batch of offline leads.
  - Deduplicates by `idempotencyKey` within tenant.
  - Inserts new leads with source `'manual'`, encrypting phone/email with tenant key.
  - Publishes `lead.created` domain event for each new lead to trigger M6 instant owner notification (<10s SLA).
- [ ] Step 5: Write unit tests in `services/cards/tests/lead-sync.spec.ts` validating batch idempotency and encryption.
- [ ] Step 6: Commit changes: `feat(cards, web-public): wire visitor telemetry dispatches and idempotent lead batch sync`.

---

### Task 5: PWA Web App Manifest, Scoped Service Worker & Offline QR

**Files:**
- Create: `apps/web-app/public/my-card-manifest.json`
- Create: `apps/web-app/public/my-card-sw.js`
- Create: `apps/web-app/src/features/my-card/qr-offline-generator.ts`
- Modify: `apps/web-app/next.config.mjs`
- Test: `apps/web-app/src/features/my-card/qr-offline.spec.ts`

- [ ] Step 1: Create `apps/web-app/public/my-card-manifest.json`:
  - `id: "onebridge-grid-mycard"`
  - `name: "OneBridge My Card"`
  - `short_name: "OneBridge"`
  - `start_url: "/my-card?source=pwa"`
  - `scope: "/my-card/"`
  - `display: "standalone"`
  - `theme_color: "#F37021"`
  - `background_color: "#FAF8F5"`
  - App icons (192x192 and 512x512 maskable arch glyphs).
- [ ] Step 2: Create `apps/web-app/public/my-card-sw.js`:
  - Service worker registering route listeners strictly under `/my-card/`.
  - Cache shell assets (HTML, CSS, JS bundles) via stale-while-revalidate.
  - Image caching strategy: Cache-first up to 60 items with 30-day LRU eviction.
  - Passthrough rule: requests outside `/my-card/` bypass the service worker completely.
- [ ] Step 3: Implement client-side `qr-offline-generator.ts` using `qrcode` to generate high-contrast SVG QR codes directly from cached card URL strings.
- [ ] Step 4: Benchmark offline QR generation in `qr-offline.spec.ts` asserting execution time $< 100$ ms (requirement: $< 300$ ms).
- [ ] Step 5: Commit changes: `feat(web-app): add PWA manifest, scoped service worker, and sub-300ms offline QR engine`.

---

### Task 6: WebCrypto Encrypted IndexedDB Store & Offline Lead Sync Queue

**Files:**
- Create: `apps/web-app/src/features/my-card/crypto-store.ts`
- Create: `apps/web-app/src/features/my-card/indexed-db.ts`
- Create: `apps/web-app/src/features/my-card/offline-sync-queue.ts`
- Test: `apps/web-app/src/features/my-card/offline-store.spec.ts`

- [ ] Step 1: Implement `crypto-store.ts`:
  - Initializes a non-extractable WebCrypto key: `window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])`.
  - Stores key in a dedicated, unextractable IndexedDB key repository.
  - Helper functions `encryptField(text)` and `decryptField(ciphertext)`.
- [ ] Step 2: Implement `indexed-db.ts`:
  - Database: `OneBridgeMyCardDB` (v1).
  - Object Stores:
    - `card_cache`: Stores personal card data (`GET /cards/me`).
    - `leads_cache`: Stores the last 50 leads with encrypted `phone` and `email`.
    - `sync_queue`: Stores pending manual leads with `idempotencyKey`, `status` (`pending`, `syncing`, `failed`), `attempts`, `createdAt`.
- [ ] Step 3: Implement `offline-sync-queue.ts`:
  - `enqueueLead(lead)`: Inserts manual lead into `sync_queue`.
  - `flushSyncQueue()`: Batches pending leads and dispatches to `POST /leads:sync`. On success, marks synced; on failure, schedules exponential retry (1m, 5m, 15m).
  - Listens to `window.addEventListener('online', flushSyncQueue)` and triggers flush on app launch.
- [ ] Step 4: Author test suite `offline-store.spec.ts` proving encrypted fields cannot be read in raw IndexedDB inspects and queue recovers smoothly on reconnect.
- [ ] Step 5: Commit changes: `feat(web-app): implement WebCrypto encrypted IndexedDB lead store and idempotent sync queue`.

---

### Task 7: In-Context Install Flow, Web Push VAPID Integration & Security Wipe

**Files:**
- Create: `apps/web-app/src/features/my-card/use-pwa-install.ts`
- Create: `apps/web-app/src/features/my-card/web-push-client.ts`
- Create: `apps/web-app/src/features/my-card/security-wipe.ts`
- Modify: `services/notifications/src/presentation/push-subscription.controller.ts`
- Test: `apps/web-app/src/features/my-card/security-wipe.spec.ts`

- [ ] Step 1: Implement `usePwaInstall.ts`:
  - Captures `beforeinstallprompt` event.
  - Guard condition: Never prompt in the first user session; trigger custom install banner after the first successful card share.
  - Respects dismissal for 14 days in local preference.
  - Displays iOS "Share -> Add to Home Screen" visual guide component for Safari users.
- [ ] Step 2: Implement `web-push-client.ts`:
  - Solicits notification permissions in context (after user toggles lead alerts).
  - Converts VAPID public key to `Uint8Array`.
  - Calls `registration.pushManager.subscribe()` and posts subscription endpoint to `POST /push-subscriptions`.
- [ ] Step 3: Implement `security-wipe.ts`:
  - Completely deletes `OneBridgeMyCardDB`.
  - Wipes service worker caches (`caches.delete()`).
  - Clears in-memory keys and session tokens.
  - Evaluates 14-day offline expiration rule: If last successful sync timestamp exceeds 14 days, initiates automatic local data wipe.
- [ ] Step 4: Author unit tests `security-wipe.spec.ts` verifying that calling `executeSecurityWipe()` leaves zero traces of leads or card details in storage.
- [ ] Step 5: Commit changes: `feat(web-app): add PWA install prompts, Web Push client, and statutory security cache wipe`.

---

### Task 8: Analytics & My Card PWA User Interfaces

**Files:**
- Create: `apps/web-app/src/features/analytics/AnalyticsFeature.tsx`
- Create: `apps/web-app/src/features/analytics/LeaderboardTable.tsx`
- Create: `apps/web-app/src/features/analytics/TimeseriesChart.tsx`
- Create: `apps/web-app/app/dashboard/analytics/page.tsx`
- Create: `apps/web-app/src/features/my-card/MyCardScreen.tsx`
- Create: `apps/web-app/src/features/my-card/HeroQrCard.tsx`
- Create: `apps/web-app/src/features/my-card/ShareRow.tsx`
- Create: `apps/web-app/src/features/my-card/SyncStatusChip.tsx`
- Create: `apps/web-app/app/my-card/page.tsx`
- Test: `apps/web-app/src/features/analytics/AnalyticsFeature.spec.tsx`
- Test: `apps/web-app/src/features/my-card/MyCardFeature.spec.tsx`

- [ ] Step 1: Implement Admin Analytics Dashboard (`AnalyticsFeature.tsx`):
  - Summary KPI cards: Total Card Views, Contacts Saved, Leads Generated, Share Clicks.
  - Period selector: 7 days, 30 days, 90 days.
  - `TimeseriesChart`: Responsive SVG line/bar chart displaying daily view and save trends.
  - Source tag distribution pill chart (QR, NFC, Direct, Social).
  - `LeaderboardTable`: Top performers with rank, name, branch, views, and leads count.
- [ ] Step 2: Mount analytics dashboard at `apps/web-app/app/dashboard/analytics/page.tsx`.
- [ ] Step 3: Implement mobile-first My Card PWA Screen (`MyCardScreen.tsx`):
  - Header with Greeting, `SyncStatusChip` ("All changes synced" vs "3 waiting to sync"), and "Update available" toast.
  - `HeroQrCard`: Branded arch frame displaying high-contrast offline QR, short link pill with copy button, source-tag selector, and full-screen modal trigger.
  - `ShareRow`: WhatsApp share, copy link, email signature helper, and informational NFC hint (hidden on iPhone).
  - Stat tiles: 7-day views, saves, and new leads directly consuming F23 summary.
  - Recent Leads list: Displays latest leads with "Untouched 24h" badge and one-tap Call/WhatsApp actions.
  - Bottom navigation bar: Card, Leads, Stats, Profile.
- [ ] Step 4: Mount My Card PWA at `apps/web-app/app/my-card/page.tsx` with `<meta name="manifest" href="/my-card-manifest.json">`.
- [ ] Step 5: Author UI component tests verifying accessibility, touch targets $\ge 44$px, and offline view fallbacks.
- [ ] Step 6: Commit changes: `feat(web-app): build admin analytics dashboard and mobile-first My Card PWA UI`.

---

### Task 9: Service Wiring, Build Runners & End-to-End Quality Gates

**Files:**
- Modify: `scripts/prod-api.mjs`
- Modify: `scripts/dev.mjs`
- Modify: `deploy/k8s/` manifests
- Modify: `docs/decisions.md`
- Create: `docs/reviews/m7-report.md`

- [ ] Step 1: Wire `services/analytics` into `scripts/prod-api.mjs` (target port 4011, route `/svc/analytics`).
- [ ] Step 2: Wire dev launcher in `scripts/dev.mjs` with port 4011.
- [ ] Step 3: Run monorepo typecheck: `pnpm typecheck` across all 20 packages (ensure 0 errors).
- [ ] Step 4: Run monorepo lint: `pnpm lint` (ensure 0 errors, 0 warnings).
- [ ] Step 5: Run full analytics and PWA test suites.
- [ ] Step 6: Record architectural decisions `D-M7-ANALYTICS` and `D-M7-MY-CARD-PWA` in `docs/decisions.md`.
- [ ] Step 7: Author implementation and verification report in `docs/reviews/m7-report.md`.
- [ ] Step 8: Commit changes: `chore: wire analytics service to runners and publish M7 verification report`.
