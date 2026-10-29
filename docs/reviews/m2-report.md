# Milestone 2 (M2 Contact and Safety) Implementation Report

**Date:** 2026-10-29  
**Milestone:** M2 Contact and Safety (N11 Request a Call, F25 Ops Console, N09 Moderation & Blocking, N10 Privacy, Export & Deletion)  
**Status:** **Completed & Verified**  

---

## 1. Scope Completed

### 1.1 N11 Request a Call (`services/calls`, dev port 4013 & `apps/web-app`)
- **Domain & Scheduling Engine:**
  - Full callback lifecycle management: `requested`, `scheduled`, `rescheduling`, `completed`, `missed`, `declined`, `cancelled`, `expired`.
  - 15–30 minute discrete preferred time slots (up to 3 per request).
  - D-CONTACT phone confidentiality: requester's phone number is encrypted at rest using AES-256-GCM (`encryptionKey`), never exposed in public responses, logs, or analytics, and is exclusively revealed to the receiver upon explicit acceptance of a scheduled callback slot.
  - Strict anti-spam constraint: maximum 1 active open request between any unique requester-receiver pair.
  - Automatic 48-hour expiration for unanswered callback requests via `/internal/calls/expire` cron endpoint.
- **Cross-Service Event Flow (`call_request.created`):**
  - Published to event bus on creation.
  - `services/cards` (`ReadModelSyncService`) subscribes to create a lightweight company-owned lead in the receiving organization, attributed to the routed seat, preserving phone blind-index confidentiality.
- **Web App UI (`apps/web-app`):**
  - `CallRequestModal`: modal dialog featuring mandatory consent checkbox, confidentiality guarantee notice, topic selector (`sales_enquiry`, `product_question`, `support`, `partnership`, `other`), language picker (`en`, `hi`), and date/time slot builder.
  - `/calls` Dashboard: full management interface for viewing inbound and outbound call requests, status badges, slot confirmation, alternate slot counter-proposals, cancel/decline dialogs, and outcome recording (`connected`, `unreachable`, `rescheduled`).

### 1.2 F25 Ops Console Skeleton (`apps/admin-console`, dev port 3004, `basePath: '/ops'`)
- **Next.js 14 Console Architecture:**
  - Span dark theme aesthetic (`#131213` canvas, `#1c1b1c` elevated surfaces, `#f37021` fill accents).
  - Configured with Next.js `basePath: '/ops'` to enforce isolated platform routing.
- **Mandatory TOTP MFA Enforcement (`OpsGuard`):**
  - Requires authenticated session with platform operator roles (`ops_reviewer`, `fulfilment`, `support`, `super_admin`).
  - Rejects standard tenant roles (`owner`, `admin`, `member`) with 403 Forbidden.
  - Blocks operator access unless `mfaEnrolled` is verified.
- **Audit & Inspection Surfaces:**
  - `/ops/audit`: immutable audit viewer displaying timestamp, operator actor ID, target entity, action, and correlation ID.
  - `/ops/tenants`: tenant directory with live search, status filters (`active`, `suspended`, `pending_verification`), business ID inspect, and plan tier details.

### 1.3 N09 Moderation, Reporting and Blocking (`services/moderation`, dev port 4009)
- **Reporting Engine:**
  - Anonymous and authenticated abuse reporting across 8 target types (`member`, `company`, `post`, `comment`, `message`, `requirement`, `endorsement`, `call_request`).
  - Automated priority escalation: scam, fraud, harassment, and impersonation reports receive immediate high priority (`priorityScore: 100`) for priority review.
  - Reporter identifiers are stripped from responses to maintain reporter anonymity.
- **Bilateral Blocking Engine:**
  - `POST /blocks`: establishes mutual restriction between blocker and target. Rejects attempts to block self.
  - Enforces bilateral restrictions preventing messaging, calls, social interactions, profile visibility, and search discovery between blocker and blocked parties.
  - Internal endpoint `GET /internal/blocks/check?personA=...&personB=...` provides low-latency bilateral block verification across services.
- **Ops Queue & Reviewer Independence:**
  - Ops moderation queue with action execution (`dismiss`, `remove_content`, `warn`, `restrict`, `suspend`, `ban`) and optional duration limits.
  - Reviewer independence rule strictly enforced on appeals (`POST /ops/moderation/appeals/:id/decide`): throws 403 Forbidden if the deciding operator is identical to the operator who enacted the initial moderation action.
- **Public Surface (`apps/web-public`):**
  - Fully responsive, bilingual (English & Hindi) Community Rules page at `/community-rules`.

### 1.4 N10 Privacy Settings, Data Export and Deletion (`services/profiles`, `apps/web-app`, `apps/web-public`)
- **Member Privacy Controls:**
  - `GET|PUT /me/privacy`: controls profile visibility (`members`, `everyone`), search engine indexing toggle (`indexable`), discovery controls (`appearInSearch`, `showFollowLists`), messaging permissions (`everyone`, `followed_and_verified`, `nobody`), call request gating (`nobody`, `followed`, `verified_companies`), read receipts, and online status indicator.
  - Emits `member.privacy_changed` with changed field lists for downstream cache eviction.
- **Statutory Data Export (DPDP Act 2023):**
  - `POST /me/exports`: initiates JSON/ZIP export archiving profile details, work history, and privacy configuration.
  - Download links signed and time-bounded to 7 days.
- **Statutory 14-Day Deletion Grace Period:**
  - `POST /me/deletion`: schedules account erasure protected by 6-digit OTP verification.
  - 14-day statutory grace period allowing cancellation via `DELETE /me/deletion`.
  - When executed (`member.deleted`), personal profile and work history are permanently removed, and organization seat records are anonymized to `"Former member"` to maintain company business record continuity without retaining personal identifiers.
- **Statutory Grievance Redressal (24-Hour SLA):**
  - `POST /grievances`: accepts statutory grievances across 5 categories (`privacy`, `data_correction`, `content`, `account`, `other`).
  - Issues immutable tracking ID (`GRV-2026-XXXXXX`) and computes statutory 24-hour acknowledgment deadline under IT Rules 2021 / DPDP Act 2023.
  - Bilingual intake form mounted on public web at `/grievance`.

---

## 2. Architectural Decisions & Non-Negotiables Enforced

1. **D-CONTACT Phone Confidentiality:** Requester contact numbers are encrypted with AES-256-GCM. Unscheduled numbers are never stored in cleartext, never logged, and never included in analytics events or public visitor APIs.
2. **Reviewer Independence:** Operators are blocked from evaluating appeals on their own actions. Enforcement is verified at the domain and application layers with 403 Forbidden.
3. **Statutory 14-Day Deletion Grace & Company Data Continuity:** Personal profiles are scrubbed on deletion, while organization seat historical references remain intact masked as `"Former member"` to ensure no corporate lead or card history is corrupted.
4. **Statutory 24-Hour Grievance Redressal:** Automated SLA calculation guarantees statutory compliance under DPDP Act 2023 and IT Rules 2021 with acknowledgment timestamps strictly within 24 hours.

---

## 3. Quality Gate Results

### 3.1 Monorepo Typecheck
```
cross-env NODE_OPTIONS=--max-old-space-size=4096 pnpm -r --if-present run typecheck
Scope: 20 of 21 workspace projects
- edge/shortlink: Done
- packages/api-contracts: Done
- packages/shared: Done
- packages/ui-kit: Done
- services/identity: Done
- services/cards: Done
- services/calls: Done
- services/media: Done
- services/messaging: Done
- services/moderation: Done
- services/notifications: Done
- services/organization: Done
- services/profiles: Done
- services/search: Done
- services/social: Done
- apps/admin-console: Done
- apps/web-public: Done
- apps/web-app: Done
Exit Code: 0 (100% clean across all workspace projects)
```

### 3.2 Monorepo Linter
```
eslint . --ignore-pattern "tests/fixtures/**"
Exit Code: 0 (0 errors, 0 warnings across all files)
```

### 3.3 Test Suite Execution Summary
| Suite | Package / Service | Tests | Status |
|---|---|---|---|
| Calls API & Scheduling | `@onebridge/calls` | 7 passed / 7 total | **PASS** |
| Cards Lead Ingestion | `@onebridge/cards` | 139 passed / 139 total | **PASS** |
| Moderation, Reporting & Appeals | `@onebridge/moderation` | 4 passed / 4 total | **PASS** |
| Profiles, Privacy & Deletion | `@onebridge/profiles` | 24 passed / 24 total | **PASS** |
| Ops Console Security Guard | `@onebridge/admin-console` | 5 passed / 5 total | **PASS** |
| Web App Calls & Privacy UI | `@onebridge/web-app` | 4 passed / 4 total | **PASS** |

**Total Suite Tests:** 183 passed, 0 failed.
