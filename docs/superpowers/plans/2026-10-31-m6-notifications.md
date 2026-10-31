# Milestone 6 (Notifications) Implementation Plan: F22 Multi-Channel Communication, DLT Templates, Quiet Hours & Delivery Monitoring

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Milestone 6 (Notifications) covering F22: multi-channel notification engine (in-app, transactional email, TRAI DLT-registered SMS, WhatsApp Business API, Web Push VAPID sending), bilingual templates (English and Hindi), granular per-user preferences, overnight quiet hours with critical alert bypass, <10s SLA latency for new leads, automatic fallback routing (Push → WhatsApp → SMS → Email), admin delivery failure monitoring, web-app notification center, and strict multi-tenancy isolation.

**Architecture:**
1. **Contracts & Event Catalogue (`packages/api-contracts`):** OpenAPI 3.1 endpoints for notifications, preferences, and delivery logs; event schemas for `card.saved_milestone`, `notification.delivered`, `notification.failed`, `lead.untouched_24h`.
2. **Channel Providers & DLT Registry (`services/notifications`):** Registered TRAI DLT templates with PE-ID, Sender ID (`ONEBRD`), and `{#var#}` variable injection; MSG91 SMS adapter, WhatsApp Business API adapter, and RFC 8291/8292 Web Push VAPID adapter with safe fallback to fakes in test/local modes.
3. **Template & Policy Engine (`services/notifications`):** 100% bilingual parity (EN/HI) for all system events; quiet hours evaluator with mandatory bypass for security alerts (`security`) and legal notices (`legal`); zero PII in push payloads.
4. **Event Consumers & SLA Latency (`services/notifications`):** Comprehensive event listener for leads, invites, access requests, NFC orders, billing milestones, card saves, and security alerts, guaranteeing <10-second end-to-end delivery for new leads.
5. **Fallback & Retry Worker (`services/notifications`):** Sequential fallback routing (Push → WhatsApp → SMS → Email) and exponential backoff retry loop (`[60s, 300s, 1800s, 7200s]`).
6. **Admin Ops Delivery Console (`apps/admin-console`):** Ops review dashboard displaying delivery attempt logs, channel health metrics, and failure notices under `<OpsGuard requiredRole="ops_reviewer">`.
7. **Customer Web App UI (`apps/web-app`):** Header notification bell with live unread badge count, dropdown/center with mark-as-read and deep links, and comprehensive notification preferences settings page.

**Tech Stack:** TypeScript strict mode, NestJS, MongoDB (`TenantScopedRepository`), `@onebridge/shared`, Web Push (VAPID), Next.js 14, Tailwind with `ui-kit` Span design tokens, Vitest.

**Spec:**
- `docs/onebridge-spec-pack/docs/features/F22-notifications.md`
- `docs/onebridge-spec-pack/docs/features/F13-shareback-leads.md`
- `docs/onebridge-spec-pack/docs/features/F17-plans-subscriptions.md`
- `docs/onebridge-spec-pack/docs/features/F19-nfc-catalogue-orders.md`
- `docs/onebridge-spec-pack/docs/features/F25-ops-console.md`
- `.agent/AGENTS.md` Sections 3, 4, 8

---

## Global Constraints & Non-Negotiable Rules

1. **New-Lead Latency SLA:** A new lead notification **must reach the card owner in under 10 seconds** from event emission.
2. **Push Payload Privacy Invariant:** Push notification payloads contain **only a title, body, and action deep link**. They must **never** contain email, phone number, visitor personal details, or unencrypted PII.
3. **TRAI DLT Compliance for Indian SMS:** Every transactional SMS sent to an Indian phone number must carry an approved DLT Template ID, approved Principal Entity ID (PE-ID), approved Sender Header (`ONEBRD`), and match the registered text format with exact `{#var#}` placeholders.
4. **Security & Legal Quiet Hours Bypass:** Per-user quiet hours (default 22:00 to 07:00 Asia/Kolkata) suppress non-critical notifications on interruptive external channels (SMS, WhatsApp, Push). However, **security alerts (`category: 'security'`) and legal notices (`category: 'legal'`) must ignore quiet hours** and dispatch immediately.
5. **Sequential Fallback Routing:** When push notification is enabled and fails (e.g. denied permission, unsupported iOS PWA, network failure), delivery must automatically fall back in order: **WhatsApp → SMS → Email**, respecting user preferences.
6. **No External Provider Calls in Tests:** All tests must run against fake provider adapters (`FakeSmsNotifier`, `FakeWhatsAppNotifier`, `FakePushNotifier`, `ConsoleEmailSender`). Real adapters (`Msg91SmsNotifier`, `WhatsAppBusinessNotifier`, `WebPushNotifier`) are activated only in production via environment configurations.
7. **Span Design System:** Span dark canvas (`#131213`), Bridge Orange (`#F37021`) as button fill only with charcoal text, Deep Orange (`#A04E08`) for text and icons on light surfaces, minimum 44px touch targets.
8. **Multi-Tenancy Isolation:** Every notification, preference, and delivery log is partitioned by `tenantId` in the repository layer via `TenantScopedRepository`.

---

## Review Focus (Edge Cases & Failure Modes)

1. **Security Alert Silencing During Quiet Hours:** An attacker attempts an unauthorized login or admin impersonation at 02:00 AM IST. If the system incorrectly applies the user's quiet hours, the critical security alert is delayed or dropped, leaving the account vulnerable. Tests must prove that `category: 'security'` dispatches immediately despite quiet hours.
2. **Push Payload PII Leakage:** A visitor shares their name and phone number on a card. If the push notification payload includes `John Doe (+919876543210) shared their card`, the OS notification system and Apple/Google push gateways receive unencrypted PII. Tests must verify the payload is sanitized to generic titles like `New lead received` with a deep link.
3. **DLT Variable Mismatch Telecom Rejections:** If an SMS template passes 3 variables to a DLT template registered for 2 variables, Indian telecom telcos drop the SMS silently. Tests must validate that the DLT registry validates parameter count and structure before dispatch.
4. **Cross-Tenant Notification Peeking:** A tenant member maliciously crafts a request to `GET /notifications/:id/read` or `GET /notification-preferences` with an ID from another tenant. The repository layer must throw `TenantIsolationError` and prevent cross-tenant access.
5. **Lead Notification Storm & Latency Degradation:** When 50 leads are submitted in rapid succession, notifications must not serialize and block each other past the 10-second SLA limit. Tests must prove asynchronous non-blocking dispatch and queueing.

---

## Task Decomposition

### Task 1: API Contracts & Domain Events Catalogue Update

**Files:**
- Modify: `packages/api-contracts/openapi.yaml`
- Modify: `packages/api-contracts/events.yaml`
- Modify: `packages/api-contracts/src/index.ts`
- Test: `packages/api-contracts/tests/contracts.spec.ts`

**Interfaces & Schemas:**
- Update OpenAPI with:
  - `GET /notifications`: paginated list, unread count, filter by `status: 'all' | 'unread' | 'read'`.
  - `GET /notifications/unread-count`: quick unread count badge.
  - `POST /notifications/:id/read`: mark single item as read.
  - `POST /notifications/read-all`: mark all items as read.
  - `GET /notification-preferences`: user preferences.
  - `PATCH /notification-preferences`: update channel toggles, quiet hours, locale.
  - `POST /internal/notify`: internal service-to-service notification dispatch.
  - `GET /ops/notifications/delivery-logs`: admin delivery logs, failure triage, and channel statistics.
- Events Catalogue in `events.yaml`:
  - `card.saved_milestone`: `{ tenantId, cardId, seatId, ownerPersonId, milestoneCount, occurredAt }`
  - `notification.delivered`: `{ tenantId, notificationId, recipientPersonId, channel, occurredAt }`
  - `notification.failed`: `{ tenantId, notificationId, recipientPersonId, channel, error, occurredAt }`
  - `lead.untouched_24h`: `{ tenantId, leadId, ownerPersonId, createdAt, elapsedHours }`

- [ ] **Step 1: Write failing contract test**
  - Verify that `packages/api-contracts` exports notification endpoints, delivery log schema, and new domain event types.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/api-contracts test`
- [ ] **Step 3: Update `openapi.yaml` & `events.yaml`**
  - Add delivery log schemas, admin ops endpoints, and missing domain events.
  - Run `pnpm contracts:gen` to regenerate clients and typings.
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/api-contracts test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(api-contracts): add M6 notification contracts, delivery log schemas, and events"`

---

### Task 2: TRAI DLT Registry & Production Channel Adapters

**Files:**
- Create: `services/notifications/src/infrastructure/dlt-templates.ts`
- Create: `services/notifications/src/infrastructure/msg91-sms.notifier.ts`
- Create: `services/notifications/src/infrastructure/whatsapp-business.notifier.ts`
- Create: `services/notifications/src/infrastructure/web-push.notifier.ts`
- Modify: `services/notifications/src/domain/channels.ts`
- Modify: `services/notifications/src/notifications.module.ts`
- Test: `services/notifications/tests/dlt-and-channels.spec.ts`

**Interfaces:**
- `DltTemplate`: `{ templateId: string, peId: string, header: string, templateText: string, variableCount: number }`
- `Msg91SmsNotifier`: implements `SmsNotifier` with DLT template formatting and MSG91 API integration.
- `WhatsAppBusinessNotifier`: implements `WhatsAppNotifier` with Meta/MSG91 template parameters.
- `WebPushNotifier`: implements `PushNotifier` with VAPID signing and payload size/PII validation.

- [ ] **Step 1: Write failing tests for DLT validation & channel adapters**
  - Test valid and invalid variable substitution against registered DLT templates.
  - Test push notification payload schema ensuring no email/phone/PII is accepted in push body.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 3: Implement `dlt-templates.ts` and adapters**
  - Implement registered DLT templates: `lead_created`, `invite_created`, `nfc_order_status`, `invoice_generated`, `security_alert`.
  - Implement `Msg91SmsNotifier`, `WhatsAppBusinessNotifier`, and `WebPushNotifier` with safe environment fallback to fakes in local/test mode.
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(notifications): implement TRAI DLT template registry and multi-channel adapters"`

---

### Task 3: Bilingual Templates (EN/HI) & Quiet Hours Critical Alert Bypass

**Files:**
- Modify: `services/notifications/src/domain/templates.ts`
- Modify: `services/notifications/src/domain/notification.ts`
- Modify: `services/notifications/src/application/notifications.service.ts`
- Test: `services/notifications/tests/templates-and-policies.spec.ts`

**Interfaces:**
- `NotificationTemplateType`: add `'card_saved_milestone' | 'nfc_order_status' | 'billing_invoice' | 'security_alert' | 'lead_untouched_24h'`.
- `NotificationsService.dispatch`: add quiet hours bypass condition:
  ```typescript
  const isCritical = input.category === 'security' || input.category === 'legal';
  const inQuietHours = !isCritical && isWithinQuietHours(now, prefs.quietHours);
  ```

- [ ] **Step 1: Write failing test for missing templates & quiet hours bypass**
  - Test Hindi and English parity for all 14 template types with Devanagari script assertions.
  - Test that security alert dispatched at 03:00 AM IST bypasses quiet hours and sends SMS/Push.
  - Test that new lead at 03:00 AM IST respects quiet hours and suppresses SMS/Push while persisting in-app.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 3: Update `templates.ts` and `notifications.service.ts`**
  - Implement comprehensive bilingual templates for cards, NFC, billing, security, and reminders.
  - Update `notifications.service.ts` to enforce the critical alert bypass invariant.
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(notifications): add full bilingual templates and quiet hours security bypass"`

---

### Task 4: Complete Event Subscriber & SLA Latency Benchmarking (<10s)

**Files:**
- Modify: `services/notifications/src/application/notification-event-subscriber.ts`
- Modify: `services/notifications/src/notifications.module.ts`
- Test: `services/notifications/tests/subscriber-and-latency.spec.ts`

**Interfaces:**
- `NotificationEventSubscriber.register`:
  - `bus.subscribe('card.saved_milestone', ...)`
  - `bus.subscribe('nfc.order_status_changed', ...)`
  - `bus.subscribe('billing.payment_succeeded', ...)`
  - `bus.subscribe('billing.invoice_created', ...)`
  - `bus.subscribe('billing.subscription_lapsed', ...)`
  - `bus.subscribe('security.alert', ...)`
  - `bus.subscribe('lead.untouched_24h', ...)`

- [ ] **Step 1: Write failing subscriber and SLA latency test**
  - Verify each subscribed event translates into correct recipient notification with action URL.
  - Test latency benchmark: simulate `lead.created` event emission, assert owner notification dispatched and logged in $< 10$ seconds.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 3: Implement event subscriber handlers**
  - Wire handlers for card milestone, NFC order tracking updates, billing invoices, and security alerts.
  - Ensure fast non-blocking dispatch with contact lookup and delivery logging.
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(notifications): subscribe to cards, nfc, billing, and security events with <10s SLA"`

---

### Task 5: Sequential Fallback Routing & Exponential Backoff Delivery Retries

**Files:**
- Modify: `services/notifications/src/application/notifications.service.ts`
- Modify: `services/notifications/src/infrastructure/mongo-notification.repository.ts`
- Test: `services/notifications/tests/fallback-and-retries.spec.ts`

**Interfaces:**
- Fallback chain: Push fails → WhatsApp (if opted-in) → SMS (if opted-in) → Email (if opted-in).
- `DeliveryLogRepository`: add `findRecentDeliveries(filter, pagination)` and `findFailureSummary()`.
- Backoff intervals: `[60, 300, 1800, 7200]` seconds.

- [ ] **Step 1: Write failing test for fallback chain & retry progression**
  - Simulate push failure: verify delivery log records push failure and immediately dispatches WhatsApp.
  - Simulate WhatsApp failure: verify fallback to SMS, and then to Email.
  - Test retry worker processing failed attempts with exponential backoff progression.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 3: Implement refined fallback routing & retry query methods**
  - Update `notifications.service.ts` fallback sequence and error recording.
  - Add delivery log query capabilities in `mongo-notification.repository.ts`.
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(notifications): implement sequential fallback routing and exponential retry worker"`

---

### Task 6: Admin Ops Console Delivery Log Monitor & Failure Notice

**Files:**
- Create: `apps/admin-console/app/notifications/page.tsx`
- Modify: `services/notifications/src/presentation/internal-notifications.controller.ts`
- Modify: `apps/admin-console/components/Nav.tsx` (or admin navigation)
- Test: `apps/admin-console/tests/notifications-delivery-monitor.spec.tsx`

**Interfaces:**
- `GET /internal/delivery-logs`: query logs with status, channel, recipient, and tenant filters.
- Admin Page: `/notifications` displaying delivery health cards, recent failures table, retry queue status, and channel filters, protected by `<OpsGuard requiredRole="ops_reviewer">`.

- [ ] **Step 1: Write failing test for admin delivery monitor page**
  - Verify table renders channel status pills, failure reasons, and retry countdown.
  - Verify access is blocked for non-ops roles.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/admin-console test`
- [ ] **Step 3: Implement controller endpoint and admin console UI**
  - Expose delivery log listing endpoint in `services/notifications`.
  - Build `apps/admin-console/app/notifications/page.tsx` with filtering, failure notice badges, and retry trigger action.
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/admin-console test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(admin-console): implement ops delivery logs monitor and failure triage page"`

---

### Task 7: Web-App Notification Center & Preferences Integration

**Files:**
- Modify: `apps/web-app/src/features/notifications/NotificationsFeature.tsx`
- Modify: `apps/web-app/src/features/notifications/NotificationSettingsFeature.tsx`
- Modify: `apps/web-app/src/components/Header.tsx` (or `AppLayout.tsx`)
- Test: `apps/web-app/src/features/notifications/NotificationsFeature.spec.tsx`

**Interfaces:**
- Header bell icon with live unread badge count pill.
- Notification center dropdown/drawer with status filter (`All`, `Unread`), mark as read on click, "Mark all as read" button, and deep-link navigation.
- Preferences page with category toggles (`lead`, `invite`, `nfc`, `billing`, `security`, `kyb`), quiet hours time inputs (start, end, timezone), and language selector (`en`, `hi`).

- [ ] **Step 1: Write failing UI tests for notification center & header bell**
  - Test header badge updates with unread count.
  - Test clicking notification marks it as read and invokes navigation.
  - Test updating quiet hours and channel preferences saves successfully.
- [ ] **Step 2: Run test to verify failure**
  - Run: `pnpm --filter @onebridge/web-app test`
- [ ] **Step 3: Implement header integration & refine notification features**
  - Connect bell icon to `unreadCount` endpoint.
  - Ensure Spanish design tokens (Bridge Orange fill, Deep Orange accents, 44px touch targets).
- [ ] **Step 4: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/web-app test`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(web-app): integrate header notification bell and refine notification center UI"`

---

### Task 8: Multi-Tenancy Cross-Tenant Isolation, Push Privacy & Quality Gates

**Files:**
- Create: `services/notifications/tests/notifications-isolation.spec.ts`
- Create: `services/notifications/tests/push-privacy.spec.ts`
- Run: `pnpm lint`, `pnpm typecheck`, `pnpm test`

**Interfaces:**
- Isolation suite:
  - Tenant A cannot read Tenant B's notifications (`findForRecipient`).
  - Tenant A cannot mark Tenant B's notification as read (`markAsRead`).
  - Tenant A cannot read or mutate Tenant B's notification preferences.
  - Tenant A cannot inspect Tenant B's delivery logs.
- Push privacy suite:
  - Dispatched push payloads strictly contain `{ title, body, url }` with 0 occurrences of `@`, phone digit patterns, or customer names.

- [ ] **Step 1: Write cross-tenant isolation and push privacy tests**
  - Implement `notifications-isolation.spec.ts` and `push-privacy.spec.ts`.
- [ ] **Step 2: Run test to verify passes**
  - Run: `pnpm --filter @onebridge/notifications test`
- [ ] **Step 3: Run full workspace quality gates**
  - Run `pnpm lint` (0 errors).
  - Run `pnpm typecheck` (0 errors across all 20 packages).
  - Run `pnpm test` across all services.
- [ ] **Step 4: Commit**
  - `git commit -m "test(notifications): add cross-tenant isolation and push privacy verification suites"`

---

## Plan Review & Handoff Checklist

- [x] **Spec Coverage:** Implements F22 completely (all channels, DLT SMS, WhatsApp, Web Push, bilingual templates, quiet hours with critical alert bypass, <10s SLA latency for leads, fallback routing, delivery logs, admin failure monitor, web-app UI, and multi-tenancy isolation).
- [x] **Step Scan:** Every step specifies checkable tests, exact file paths, signatures, and commands.
- [x] **Type Consistency:** Types match across `api-contracts`, `services/notifications`, and `web-app`.
- [x] **Review Focus:** Explicitly tests quiet hours security bypass, push payload zero-PII sanitization, DLT variable validation, cross-tenant isolation, and lead latency under load.
