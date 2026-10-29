# Milestone 1 (M1 Foundations) Implementation Report

**Date:** 2026-10-29  
**Branch:** `feat/vps-auth`  
**Milestone:** M1 Foundations (F22 Notifications, Media Service, N08 Chat Follow-ups)  
**Status:** **Completed & Verified**  

---

## 1. Scope Completed

### 1.1 F22 Notifications Service (`services/notifications`, dev port 4008)
- **Domain & Channel Engine:**
  - In-App notifications stored in MongoDB (`notifications` collection).
  - Production Email delivery via `@onebridge/shared/email` (`SmtpEmailSender` and `ConsoleEmailSender`).
  - Pluggable fake adapters for SMS, WhatsApp, and Web Push.
  - Recipient contact lookup at dispatch time through identity; recipient email and phone are never stored in delivery logs (privacy compliance).
  - Overnight quiet hours in IST (`Asia/Kolkata`, default 22:00–07:00) delay non-critical push/SMS/WhatsApp.
  - 100% bilingual template parity (English and Hindi) with versioned templates. Notification text for `message_received` never leaks message body preview text (D-PRIVACY).
  - Sequential fallback dispatch: Push failure or quiet-hours suppression triggers dynamic fallback cascade **WhatsApp -> SMS -> Email** bounded by recipient preferences.
  - Exponential backoff delivery retries: 1m, 5m, 30m, 2h, then marked failed, with retry handler `retryPendingDeliveries()`.
  - Scheduled background tasks: `sendUntouchedLeadReminders()` (24-hour uncontacted lead reminder) and `sendDailyDigest()` (collated activity summary).
- **Event Subscriptions (`NotificationEventSubscriber`):**
  - `lead.created`: Dispatched directly (< 10 seconds) to card owner seat holder.
  - `invite.created`: Sent to invitee email.
  - `access_request.created`: Sent to company Owner and Admins.
  - `follow.created`: In-app notification to followed profile.
  - `message.sent`: Dispatched **only when recipient is offline** (checked via messaging presence `/internal/presence`); if offline, immediate push/in-app sent and a 10-minute delayed unread check (`/internal/conversations/:id/unread`) scheduled before sending email; **no message text in payload**.
  - `conversation.assigned`: Seat holder notified.
  - `kyb.status_changed`: Company Owner and Admins notified.
- **Frontend UI (`apps/web-app`):**
  - Dynamic unread count badge in `AppShell` navigation header and `MemberPageShell`.
  - 60-second polling interval in dashboard for live notification counts.
  - `/notifications` page with list, mark-as-read, mark-all-read, and unread filters.
  - `/settings/notifications` page featuring an event x channel matrix, quiet hours configuration, and language selector.

### 1.2 Media Service (`services/media`, dev port 4012)
- **Upload & Security Pipeline:**
  - Multipart uploads supporting JPEG, PNG, WebP, and PDF up to 25 MB.
  - Magic-bytes inspection to prevent executable/script file spoofing.
  - Automated image sanitization via `sharp`, scrubbing all EXIF metadata and GPS geolocation.
  - Malware scanning port with fake scanner identifying EICAR signatures; blocked files are permanently withheld from serving.
  - Storage on local disk under `MEDIA_DIR` (`.data/media`).
  - Signed URL generator issuing 5-minute HMAC-SHA256 tokens.
  - Service-to-service access grant model via `POST /internal/media/{id}/grant`.
  - SSRF-safe link preview endpoint `GET /media/link-preview` powered by `@onebridge/shared/link-preview`, rejecting loopback, RFC 1918 private, link-local, RFC 4193, and cloud metadata (169.254.169.254) IPs with 3s timeout and 1MB size limit.
  - Automated purge of expired temporary exports and blocked files via `cleanupExpiredMedia()`, exposed via `POST /internal/media/cleanup` (guarded by `x-service-key`).

### 1.3 N08 Chat Follow-ups & Integrations (`services/cards`, `services/messaging`)
- **Chat Lead Capture:**
  - Updated `LeadPersonalData` and blind indexing in `@onebridge/shared` to allow optional phone for chat leads.
  - Cards subscribes to `conversation.started` to generate lightweight leads linking to `conversationId` with zero visitor contact exposure (D-CONTACT).
- **Company Enquiry Routing:**
  - Cards exposes `/internal/orgs/{tenantId}/enquiry-route`.
  - Messaging routes incoming `member_company` conversations directly to designated branch/default seats.
- **Presence & Read Indicators:**
  - Messaging exposes `GET /internal/presence` and `GET /internal/conversations/:id/unread` (guarded by `x-service-key`) to support presence-aware notification suppression and unread checks.
- **Chat Attachments:**
  - Up to 10 image/PDF attachments per message.
  - Staging chips with upload progress and size validation.
  - Chat bubbles rendering thumbnail images and PDF download cards.

---

## 2. Verification & Quality Gates

### 2.1 Typecheck
- **Command:** `pnpm typecheck`
- **Result:** **18 of 18 workspace projects clean (0 errors)**.
  - `edge/shortlink`: Passed
  - `packages/api-contracts`: Passed
  - `packages/shared`: Passed
  - `packages/ui-kit`: Passed
  - `services/identity`: Passed
  - `services/cards`: Passed
  - `services/media`: Passed
  - `services/notifications`: Passed
  - `services/messaging`: Passed
  - `services/organization`: Passed
  - `services/profiles`: Passed
  - `services/search`: Passed
  - `services/social`: Passed
  - `apps/web-app`: Passed
  - `apps/web-public`: Passed

### 2.2 Lint
- **Command:** `pnpm lint`
- **Result:** **Clean (0 errors, 0 warnings)** across all packages and files.

### 2.3 Automated Test Results
- **`services/notifications`**:
  - `tests/notifications-http.spec.ts`: 8 passed
  - `tests/notifications.domain.spec.ts`: 4 passed
  - **Total:** 12 passed (including presence check, quiet hours, cross-person isolation, sequential fallback, retry backoff, and event subscribers).
- **`services/media`**:
  - `tests/media-http.spec.ts`: 10 passed
  - `tests/media.domain.spec.ts`: 6 passed
  - **Total:** 16 passed (including magic-bytes, EICAR malware block, EXIF stripping, signed URLs, SSRF-safe link preview, and expired media cleanup).
- **`services/messaging`**:
  - `tests/messaging.spec.ts`: 20 passed (including attachments, enquiry routing, actor presence, and unread checks).
- **`packages/shared`**:
  - `tests/link-preview.spec.ts`: 9 passed
  - `tests/collection-classification.spec.ts`: 5 passed
  - `tests/lead-encryption.spec.ts`: 10 passed
  - **Total:** 140 passed across all shared tests.
- **`apps/web-app`**:
  - `tests/member-page-shell.spec.tsx`: 1 passed
  - `src/features/messages/MessagesApp.spec.tsx`: 9 passed
  - `src/features/notifications/NotificationsFeature.spec.tsx`: 4 passed
  - **Total:** 14 passed.
- **`services/cards`**:
  - `tests/company-profile.spec.ts`: 12 passed
  - `tests/lead.domain.spec.ts`: 3 passed
  - **Total:** 15 passed.

---

## 3. Decisions Logged
- **`D-M1-FOUNDATIONS`**: Logged in `docs/decisions.md` detailing the completed F22, Media, and N08 foundations, contract sync, privacy rules, presence checks, sequential fallbacks, retry backoffs, SSRF protections, and test coverage.

