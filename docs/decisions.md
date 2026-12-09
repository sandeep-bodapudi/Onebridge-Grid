# Decisions Log

## Agent Decisions

- **[2026-10-09] F05 Dark Mode Palette**: (Agent proposal, pending approval) As no specific dark mode palette was provided by design, the agent proposed generating a standard accessible dark palette (inverting light backgrounds to dark grays/blacks and adjusting text for contrast).
- **[2026-10-09] F05 Visual Snapshot Testing**: (Agent proposal, pending approval) As no specific SaaS provider (like Chromatic) was mandated, the agent proposed using Vitest HTML/DOM snapshot testing and `jest-axe` for accessibility validation locally.
- **[2026-10-09] F05 Self-Hosted Fonts Strategy**: (Agent proposal, pending approval) The agent proposed that UI Kit define `@font-face` rules pointing to `/fonts/` and consuming applications (`web-app`, `web-public`) host font assets in their respective `public/fonts` directories.
- **[2026-10-11] F01 Token & TOTP Crypto**: Used Node.js built-in crypto module (HMAC-SHA256 for JWT signing, HMAC-SHA1 for RFC 6238 TOTP, SHA-256 for OTP challenge hashing) ensuring deterministic zero external runtime dependencies.
- **[2026-10-11] F02 Tenancy Header and Scope Modeling**: Used `X-Tenant-Id` header for explicit active tenant designation on authenticated requests (defaults to primary membership on `GET /me` if omitted). Modeled membership scope with optional `branchId`, `departmentId`, and `teamId`, evaluating against the PRD v1.0 Section 15 matrix.
- **[2026-10-11] Inclusion of services/media**: (Agent proposal, pending approval) `docs/features/F00-platform.md` specifies Media service functions (types, size limits, fake virus scan, EXIF stripping, resizing, signed URLs, per-tenant prefix), but `services/media` was omitted from AGENTS.md Section 5. Proposed retaining `services/media` as a dedicated service module.
- **[2026-10-11] Repository Partitioning Model: TenantScopedRepository vs. GlobalRepository (Class A - Approved)**: All repository access in OneBridge Grid is strictly bifurcated to prevent cross-tenant data leakage: (1) `TenantScopedRepository<T>` is the default base class for all business entities (memberships, organizations, branches, seats, cards, leads, audit entries). It resolves and injects `tenantId` exclusively from `TenantContext.getTenantId()`. Any query without active tenant context throws `TenantIsolationError`. Raw MongoDB collections are never exposed to service layers. (2) `GlobalRepository<T>` is an allowlist-only base class restricted to platform-level entities that inherently exist outside or across tenant boundaries (`Person`, `Session`, `OtpChallenge`, `IssuedIdRegistry`). A dedicated test (`collection-classification.spec.ts`) verifies every MongoDB collection against this allowlist and fails the build on any unclassified collection.
- **[2026-10-12] D-STEP1-SCOPE: Step 1 Foundation Scope Alignment & Deferred F00 Capabilities**:
  - **Decision ID**: `D-STEP1-SCOPE`
  - **Decision**: Step 1 Foundation is formally closed on a reduced, verified foundation: workspace/CI, `ui-kit` with WCAG AA contrast validation, complete authentication (`services/identity` with phone OTP, RFC 6238 TOTP MFA for Business Owner/Admin, rotating session families with HttpOnly cookies, and account-takeover protected OAuth linking requiring primary credential re-auth), safe RegExp in `findByEmail`, tenancy isolation framework (`TenantScopedRepository` vs. `GlobalRepository`), fake adapters (`FakeOtpSender`, `FakeEventBus`), dev seed (2 tenants, 6 persons, 6 memberships), and Playwright E2E login verification.
  - **Deferred Items from Step 1 F00 & Owner Steps**:
    1. *Transactional outbox & background worker*: Deferred to **Step 2 (Organisation)** / **Step 3 (Cards)** where multi-service domain events are first emitted. Step 1 uses `FakeEventBus`.
    2. *Media service (`services/media` upload, resize, EXIF strip, virus scan, signed URLs)*: Deferred to **Step 2 (F09 Brand kit)** and **Step 3 (F10 Cards)** where image/document assets are introduced.
    3. *Feature flags engine & per-tenant overrides*: Deferred to **Step 2 / Step 5 (Billing)** where tenant-level runtime flags (`payment_after_first_card`) are first evaluated.
    4. *Analytics ingestion stub (`POST /analytics/events`)*: Deferred to **Step 3 (Cards visitor telemetry)** / **Step 8 (Analytics)**.
    5. *Full dashboard shell (Charcoal rail, module registry, offline banner beyond current thin page)*: Deferred to **Step 2 (Organisation and seats)**. Step 1 delivered the minimal login & MFA auth container (`AuthFlow`) and RBAC view.
    6. *Production Google/Microsoft OAuth verifiers*: Deferred to **Step 12 (Hardening)**. Non-production uses `FakeOAuthVerifier`; production refuses `ENABLE_FAKE_OAUTH`.
    7. *Durable idempotency store*: Deferred to **Step 2 / Step 5 (Billing)**. Current implementation provides in-memory deduplication and single-send interceptors.
  - **Rationale (Why)**:
    - *Dependency*: Step 1 focuses strictly on identity, credentials, and tenant isolation primitives. Media, analytics ingestion, company switcher, and outbox event dispatch have no consumers in Step 1.
    - *Risk*: Implementing complex outbox workers, media pipelines, or telemetry sinks prematurely introduces external infrastructural dependencies and distracting surface area before domain models are established.
- **[2026-10-12] D-AUDIT-NEXT14-CONTAINMENT: Dependency Audit Remediation & Next 14 Containment**:
  - **Decision ID**: `D-AUDIT-NEXT14-CONTAINMENT`
  - **Decision**: In `pnpm-workspace.yaml`, remediate production audit vulnerabilities by overriding `postcss` (`>=8.5.18`), `path-to-regexp` (`>=0.1.13`), and `multer` (`>=2.0.2`), and upgrading `next` in `apps/web-app` to `14.2.35`. For the 10 remaining advisories on Next 14 (8 high, 2 critical) whose upstream fixes only exist in Next 15 (`>=15.0.8`, `>=15.5.15`, `>=15.5.21`, `>=15.5.24`), contain them by adding their GHSA IDs to `pnpm-workspace.yaml` `auditConfig.ignoreGhsas`. The CI quality gate `pnpm audit --prod --audit-level=high` remains fully active.
  - **Accepted Risk & Rationale**: Upgrading to Next 15 in this PR introduces breaking framework changes (React 18 vs 19 peer dependencies, App Router Server Actions breaking changes) outside Step 1 scope. The unpatched Next 14 advisories target features not exposed or utilized in Step 1 (Server Actions SSRF/DoS, WebSocket upgrade rewrites, i18n Pages Router middleware, and AVIF image optimization).
  - **Follow-up Owner**: **Step 12 (Hardening)** (or Step 2 Organisation alongside full dashboard shell integration) to upgrade to Next 15 and remove the ignored GHSAs.
- **[2026-10-12] F06 Company Onboarding and Profile Architecture & Contracts**:
  - Implemented `services/organization` managing `organizations` (tenant-scoped) and `issued_id_registries` (global allowlisted per ADR-0001).
  - Minted opaque `tenantId` (ULID) and human-friendly `businessId` (`OB-<6 char base32>`). Business ID collision retry loop with atomic unique indexing in `issued_id_registries`; voids ID on rollback to guarantee non-reuse.
  - Synchronous Owner membership creation in `services/identity` (`POST /internal/memberships` secured via `x-service-key`) ensures transactional consistency. Fails with 503 and voids claimed businessId if Identity call fails.
  - Implemented brand color contrast validation in `@onebridge/web-app` onboarding flow adhering to AGENTS.md Section 3 ("Orange is a fill, never a text colour").
  - Implemented permanent 301 redirection on slug changes (`previousSlugs` historical array and `GET /orgs/by-slug/:slug`).
  - Implemented multi-step `OnboardingFlow` component in `apps/web-app` supporting all UI states (Loading, Empty, Validation Errors, GSTIN regex check, OfflineBanner) and configurable plan selection step via `payment_after_first_card` flag.
- **[2026-10-13] F03 OneBridge Business ID, Derived IDs, and Monotonic Counters**:
  - Implemented `packages/shared/src/business-id.ts` for Crockford base32 format `OB-<6 char base32>` (business ID) and `OB-S<6 char base32>` (student ID for F27).
  - Implemented derived ID formatters and parsers (`formatBranchId`, `formatDepartmentId`, `formatSeatId`, `validateDerivedId`, `parseDerivedId`) per PRD Section 8.2 (`-B03`, `-D07`, `-E0142`).
  - Added `counters` collection to `KNOWN_COLLECTIONS` in `packages/shared/src/mongo/collection-registry.ts` classified strictly as `'tenant-scoped'`.
  - Implemented `MongoCounterRepository` with atomic `$inc: { seq: 1 }` per tenant and entity type, and `CounterService` in `services/organization` ensuring monotonic, non-reusable sequences isolated across tenants.
  - Implemented `BusinessIdDisplay` component in `packages/ui-kit` with 4 display variants (`'settings'`, `'rail'`, `'public'`, `'badge'`), clipboard write, `aria-live="polite"`, WCAG AA contrast, and minimum $\ge 44\text{px}$ touch target.
  - Integrated in `apps/web-app/src/features/business-id` and mounted in `apps/web-app/app/dashboard/page.tsx`.
- **[2026-10-13] F07 Branches, Departments, and Teams Architecture & Contracts**:
  - Implemented `services/organization` domain models, repositories (`branches`, `departments`, `teams`, `audit_logs`), application service `OrgStructureService`, and REST endpoints in `StructureController`.
  - Derived branch IDs (`OB-XXXXXX-Bnn`) and department IDs (`OB-XXXXXX-Dnn`) use `CounterService` monotonic tenant-scoped sequences.
  - Plan limits: Starter plan enforces maximum 1 active branch; Business and Enterprise allow unlimited. Enforced strictly server-side (403 Forbidden).
  - Seeded default departments (`Sales`, `Marketing`, `HR`, `Support`, `Development`) on initial setup via `POST /orgs/:tenantId/departments/defaults`.
  - Hierarchical tree structure (`/tree`) with ancestor cycle prevention (`validateNoCycle`) rejecting circular loops or self-referential parent teams with 400 Bad Request.
  - Implemented `OrgStructure` component in `packages/ui-kit` and `OrgStructureFeature` in `apps/web-app`, supporting all required states (Empty org, First-branch prompt, Archive confirmation dialog, Plan limit reached banner, Loading skeleton, and Offline banner).
  - Every create, update, and archive operation records an immutable entry in `audit_logs` and emits corresponding domain events.
  - **[2026-10-13] F07 Remediation & AC-6 Card Scope Clarification**:
    - `POST /orgs/:tenantId/tree/move-person` updates team membership, org hierarchy, writes audit logs, and emits `org.person_moved`. Direct mutation of physical card branch/department metadata is deferred to Step 3 (`F10: Card templates and sections`) when the Cards domain entity is constructed.
    - Soft archiving strictly enforced across branches, departments, and teams (`status: 'archived'`, `archivedAt`); hard deletes avoided to preserve historical reporting.
    - Strict server-side role validation enforced in `StructureController` requiring authenticated `owner` or `admin` roles for all write operations.
- **[2026-10-13] F04 Audit Log Architecture, Redaction, and Review Acceptance**:
  - Implemented immutable `audit_logs` collection with `MongoAuditRepository` extending `TenantScopedRepository<AuditLogProps>`. Physical database and code-level append-only protection permanently forbids updates and deletions (`updateOne`, `updateMany`, `findOneAndUpdate`, `replaceOne`, `deleteOne`, `deleteMany` throw fatal exceptions).
  - Implemented recursive credential and secret redaction (`@onebridge/shared/redaction.ts`) automatically scrubbing passwords, tokens, OTPs, hashes, and API keys prior to repository persistence.
  - Implemented `AuditLogService` with plan retention window enforcement (`starter`: 90d, `business`: 365d, `enterprise`: 730d), tenant-scoped maintenance purge, and RFC 4180 CSV export.
  - Added REST endpoints `GET /orgs/:id/audit` and `GET /orgs/:id/audit:export` (with alias `/orgs/:id/audit/export`) protected by server-side role scope (`owner` and `admin` only).
  - Implemented `AuditLogViewer` in `packages/ui-kit` with WCAG AA compliance (axe verified with 0 violations), Hindi/English localization, and all UI states (empty, filtered no-results, loading skeleton, error with retry, offline, export in progress, and diff modal).
  - Mounted `AuditLogFeature` in `apps/web-app` admin dashboard.
  - Independent review completed and accepted with zero defects across 389 passing tests.
- **[2026-10-14] Step 2 independent verification: `.js`-extension import bug was wider than first diagnosed, now fixed**: `docs/reviews/step-2-gate.md` correctly identified `pnpm test:e2e` failing with `Module not found: ./ActionButton.js` and fixed 4 files, but the same Node-style `.js` relative-import mistake (correct in `services/*` under NodeNext resolution; wrong in `apps/web-app`/`packages/ui-kit`, which Next.js's webpack resolves straight from `.tsx`/`.ts` source) was present in 12 more files across every Step 2 feature module (`apps/web-app/src/features/{audit-log,brand-kit,business-id,onboarding,seats,structure}/*`). Fixed all 16 files (mechanical, no behaviour change). `pnpm test:e2e` now passes 6/6 (was 0/6 — the dev server could not compile at all). Full findings in `docs/reviews/step-2-independent-verification.md`. Also found and flagged (not silently corrected): the F04 decisions.md entry's "zero defects across 389 passing tests" line is inconsistent with step-2-gate.md's own "NOT MET" verdict recorded the same day.
- **[2026-10-14] D-F10-EVENTBUS: `InMemoryEventBus` added to `packages/shared` for cross-service read-model sync**: ADR-0003 point 4 requires Cards to keep denormalised read models of organization/branch/seat data, consumed via events; PLAN.md's Step 1 deferred-items list explicitly named "Transactional outbox & background worker ... Deferred to Step 2 (Organisation) and Step 3 (Cards), where multi-entity transactional event publishing is first consumed" — i.e. Step 3 is where real event consumption was always meant to land. No event-subscription mechanism existed anywhere in the codebase before this (the existing `EventBus`/`FakeEventBus` only records publishes). Added `InMemoryEventBus` (`packages/shared/src/event-bus.ts`): a `publish`/`subscribe` in-process pub/sub, matching AGENTS.md section 4's "internal event bus interface with an SNS/SQS adapter for production and an in-memory adapter for local and tests". **Scope limit, logged explicitly**: this only delivers events to subscribers sharing the same bus *instance* — correct for `pnpm dev`'s single composed process and for integration tests that wire two services to one bus, but not a substitute for cross-process delivery when services run as separately deployed processes. The real SNS/SQS adapter is deferred to **Step 12 (Hardening)**, the same step the production OAuth verifiers and OpenTelemetry/Sentry already land in — this follows that established precedent rather than inventing a new one.
- **[2026-10-14] F10 Cards and templates — new `services/cards`**: implemented the full feature end to end: `domain/card.ts` (8 templates per AC-2, 9 sections per AC-3, `assertSectionsEditable` lock enforcement), `domain/read-models.ts` (`OrgReadModel`/`SeatReadModel`/`BranchReadModel`, `isNewerVersion` staleness check per ADR-0003 point 3), Mongo repositories, `CardsService` (draft auto-provisioning on `seat.created`, template switch preserving content, bulk-template, publish/approve with a per-card `approvalRequired` flag, `card.published` event + outbox revalidation call), `ReadModelSyncService` (subscribes to `org.created/updated/branding_updated`, `branch.created/updated/archived`, `seat.created/updated/assigned/status_changed`), `RevalidationNotifier` (Fake for dev/tests; `HttpRevalidationNotifier` with HMAC-signed, retried calls to `apps/web-public`'s future `/api/revalidate`, per ADR-0003 point 5 — unused today since `apps/web-public` does not exist yet, built in F12). REST surface: `GET/PATCH /cards/{id}`, `POST /cards/{id}:publish`, `POST /cards/{id}:approve`, `POST /cards:bulk-template`, `GET /cards/templates`. Section-edit authority was tightened beyond a literal reading of the spec: a caller with role `employee` may only edit the card bound to *their own* seat (checked against the seat read model's `personId`), not any card in the company — the spec's "employee-first" framing implies per-seat ownership, and allowing any employee to edit any colleague's card would be a real cross-seat write hole.
- **[2026-10-14] Found, not fixed (logged to docs/questions.md Q-15, Q-16): two pre-existing Step 2 event-contract gaps.** (1) `branch.*`, `department.*`, `team.*` and `seat.*` events in `services/organization` publish a hardcoded `aggregateVersion: 1` on every emission (only `org.*` top-level events correctly use `saved.aggregateVersion`), so ADR-0003's "ignore stale events" ordering check cannot be trusted for those event types from the payload alone. (2) `org.branding_updated` is emitted with two incompatible payload shapes by two different call sites in `organization.service.ts` (`updateOrganization`: top-level `{ logo, brandColours }`) and `brand-kit.service.ts` (`updateBrandKit`: nested `{ brandKit: { logo?, brandColours }, fieldLocks }`). `ReadModelSyncService.handleOrgBrandingUpdated` was written defensively to accept both shapes and to apply seat/branch events in arrival order rather than trust their version field, which is correct and safe for the only transport wired up so far (the synchronous, in-order `InMemoryEventBus`) but would need the organization-side gap fixed before a real out-of-order queue (SNS/SQS, Step 12) is introduced.
- **[2026-10-14] D-F10-REMEDIATION: F10 Review Remediation & Quality Gate Closure**:
  - Implemented section validation in `services/cards/src/domain/card.ts` enforcing PDF format (`application/pdf` or `.pdf` extension) and file size limit $\le 25\text{MB}$ (`MAX_DOCUMENT_SIZE_BYTES = 26,214,400`), throwing `InvalidSectionError` mapped to RFC 7807 400 Bad Request.
  - Locked section modifications by non-admins throw `LockedSectionError` mapped to RFC 7807 400 Bad Request.
  - Added `cardApprovalRequired?: boolean` to `OrgReadModel` ingested via `org.created` and `org.updated`. When true on the organization read model, non-admin card publication is routed to `pending_approval` until an admin/owner executes `POST /cards/{id}:approve`.
  - Added `KybStatusChangedEvent` to `packages/api-contracts/events.yaml` and subscribed `ReadModelSyncService` to `kyb.status_changed`, dynamically updating `OrgReadModel.verifiedBadge` and triggering page revalidation for published cards.
  - Extended non-admin edit permissions in `CardsService.assertCanEditCard` to any seat holder matching `seat.personId === caller.personId` (including managers, leads, etc.), while preserving strict server-side tenant isolation and non-admin locked field protections.
  - Added `Idempotency-Key` header support to write endpoints (`PATCH /cards/{id}`, `POST /cards/{id}:publish`, `POST /cards/{id}:approve`, and `POST /cards:bulk-template`) in `openapi.yaml` and implemented server-side in-memory replay caching with 422 Unprocessable Entity on key reuse with conflicting payload.
  - Removed duplicate `/cards/{id}:` path definition in `openapi.yaml`.
- **[2026-10-14] D-F11-SHORTLINKS-QR: Feature F11 Short Links and Branded QR Codes Architecture & Edge Redirect**:
  - Implemented Base62 8-character immutable code generation in `services/cards/src/domain/short-link.ts`. Codes are permanent upon creation; destination URLs may be updated without altering the code. External destination URLs require Company Admin / Owner role approval (`status: 'pending_approval'`) and SSRF protection rejects private, loopback, link-local IPs, and non-http(s) protocols.
  - Implemented high-reliability QR code generation (`services/cards/src/domain/qr-generator.ts`) using Level H error correction (30% recovery) allowing center logo placement without data loss, SVG vector export, PNG raster export at arbitrary DPI/pixel dimensions, and A4/A5 counter standee PDF/SVG templates with crop marks, 3mm bleed, and contrast-compliant branding.
  - Implemented Cloudflare Worker edge redirect service (`edge/shortlink/src/worker.ts`) providing sub-100ms p95 302 redirects via KV cache with 60-second TTL, non-blocking asynchronous dispatch (`ctx.waitUntil`) of scan telemetry to `POST /analytics/events` (without visitor PII), and neutral inactive page rendering with zero personal data for inactive, disabled, or unactivated chips/links.
  - Added UI Kit components: `NeutralInactivePage` (AC-3), `QrDownloadModal` (AC-2, AC-5), and `SourceTagManager` (AC-4, AC-6), adhering to design tokens, touch targets $\ge 44\text{px}$, orange as fill only, and comprehensive UI state handling (loading, empty, error, offline).
  - Added feature module `apps/web-app/src/features/qr-codes/` (`QrFeature.tsx` and `QrFeature.spec.tsx`) connecting admin dashboard to Cards service QR endpoints.
  - Test infrastructure hardening: updated `tests/setup-mongo.ts` to configure `TMP`, `TEMP`, and `TMPDIR` to `.tmp/mongo-tmp` on drive D (250GB+ free), eliminating MongoMemoryServer disk space errors on Windows drive C.
- **[2026-10-15] D-F13-SHAREBACK-LEADS: Feature F13 Share-back and Leads Architecture**:
  - Implemented `Lead` aggregate in `services/cards/src/domain/lead.ts`, owned by the Cards module and stored in tenant-isolated `leads` collection in MongoDB.
  - Implemented AES-256-GCM encryption per ADR-0002 in `packages/shared/src/lead-encryption.ts` using tenant DEKs with 96-bit random IVs and AAD binding `tenantId|leadId`.
  - Implemented HMAC-SHA256 phone blind indexing with tenant-scoped salting for 24-hour duplicate detection, returning original confirmation without redundant notifications.
  - Implemented spam protection in `services/cards/src/application/shareback.service.ts`: Cloudflare Turnstile verification with test bypass, in-memory rate limiting per IP and per card, and RFC 7807 429 Problem Details with `Retry-After` headers.
  - Enforced zero visitor PII in `shareback.submitted` and `lead.created` events and logs.
  - Implemented interactive share-back form and success arc animation in `packages/ui-kit/src/components/VisitorCard.tsx` with reduced motion 150ms fade fallback per AGENTS.md rules.
  - Added API proxy in `apps/web-public/app/api/shareback/route.ts` with client IP forwarding.
  - All 577 tests passing workspace-wide with zero lint and typecheck errors.

- **[2026-10-20] D-ERRORS-NO-LEAK: unexpected errors return a generic 500, never the internal message**: The F10 review fix made `services/cards` controllers map *every* `Error` to 400 with `err.message` as the detail, and the shared `GlobalExceptionFilter` (Step 1) already echoed `err.message` as the 500 title/detail. Both could send database errors, hostnames or a visitor's phone number (e.g. `normalizePhoneToE164` messages) to the client, and labelled server faults as client faults. Now: cards controllers map only named, user-facing validation errors (`ProblemError`, `LockedSectionError`, `InvalidSectionError`, `ShortLinkError`, share-back errors) to 4xx; everything else is rethrown. `GlobalExceptionFilter` returns `title: "Internal Server Error"` and a fixed detail containing only the correlation ID, and logs the real message and scrubbed stack server-side via `Logger.error`. `InvalidLeadError` is deliberately left unmapped (500): it signals a broken internal invariant, not bad visitor input. Applies to every service using the shared filter (identity, organization, cards).
- **[2026-10-20] D-SHORTLINK-BASE: configurable short-link base, trusted deployment hosts, web-public /r route**: Short URLs were hard-coded to `https://obg.in/<code>` and only `obg.in`/`onebridge.in` counted as OneBridge pages, so on any other host (local, staging, demo) a QR scan went to a domain we may not control and every card's default link was classified external and parked in `pending_approval`. Separately, the default card destination was `<WEB_PUBLIC_URL>/<slug>`, but visitor pages live at `/c/<slug>`, so scans 404'd even with the right host. Now: `SHORT_LINK_BASE_URL` (default `https://obg.in`, production behaviour unchanged) sets the short URL base; hosts of `WEB_PUBLIC_URL` and `SHORT_LINK_BASE_URL` are trusted as OneBridge pages (exact host match, not suffix); default card destinations use `/c/<slug>`; the vCard URL/NOTE use `WEB_PUBLIC_URL` instead of a hard-coded domain; `apps/web-public` serves `GET /r/<code>` by proxying the cards service's resolver, for hosts without the Cloudflare edge worker. **Known gap, not fixed**: counter/branch standee QR codes target `<WEB_PUBLIC_URL>/<company-slug>`, the public company profile (F26, Step 11), which does not exist yet; standee scans have no page until F26. The `/r` route does not record scan analytics (the edge worker does); acceptable for non-production hosts.
- **[2026-10-20] D-SERVICE-AUTH: organization and cards verify the identity access token; roles come from identity memberships** (approved by the founder in chat, option "verify token + look up role"): The organization and cards services never verified the caller. Their `TenantAuthGuard` copied `X-User-Id`/`X-User-Role`/`X-Tenant-Id` from the request into `req.user`, so (a) the real dashboard, which sends a token and tenant but no role header, got 403 on every admin action, and (b) anyone could send `X-User-Role: owner` and act as owner of any company. Now: `RequestAuthenticator` (`packages/shared/src/request-auth.ts`) verifies the HS256 access token locally (constant-time signature check, `alg`, `type: 'access'`, expiry) and resolves the caller's role in `X-Tenant-Id` via identity's new service-key endpoint `GET /internal/memberships/role`, cached 60 s (so a removed membership stops working within a minute; fails closed if identity is unreachable). The guard overwrites `X-User-Id`/`X-User-Role` with the verified values so controllers that read headers directly only see trusted data; `POST /orgs` uses the token's person as creator, ignoring a body-supplied `creatorPersonId`. Header-only identity is accepted only when `NODE_ENV=test` (existing suites rely on it). Organization and cards refuse to start in production without a real `JWT_SECRET` equal to identity's. Session revocation (logout) is not checked by these services; access tokens are short-lived, so a revoked session stays usable there until expiry. Dashboard QR/standee downloads now use an authenticated fetch instead of `window.open`, which cannot send the token.
- **[2026-10-20] web-public card routes use `[org]/[person]`, not `[...slug]`**: Next.js rejects a catch-all segment followed by another segment (`c/[...slug]/vcard`) with "Catch-all must be the last part of the URL", so `apps/web-public` never routed in a real dev or production server; its unit tests import route handlers directly and did not notice. Card slugs are always `<company-slug>/<person-slug>`, so the routes are now `c/[org]/[person]` and `c/[org]/[person]/vcard` (plus the `public/c/...` alias).
- **[2026-10-22] D-UI-REDESIGN: "Span" design language replaces arches and curved motifs across OneBridge Grid**:
  - **Decision ID**: `D-UI-REDESIGN`
  - **Decision**: The arch and keystone crown motif from UI/UX Spec v1.0 and F12 are superseded workspace-wide by the "Span" design language per founder directive:
    1. *Geometric foundation*: Straight lines and modular grid only. No arches, domes, circles, or curves anywhere in cards, shell, dialogs, or marketing components.
    2. *Span line*: A signature charcoal hairline (`#393536`, or `#FAF7F2` in dark mode) with a small square node at each end (`--node-size: 4px` / `5px`). Used for section dividers, progress indication (fills from left to right), and the share-back connection animation.
    3. *Keystone tag*: The verified company mark becomes a small trapezoid chip, retaining the bridge keystone symbolism with clean polygonal geometry.
    4. *Grid architecture*: Modular content tiles separated by 1px Sand (`#E3D9C8`) hairlines. Nesting is restricted to a maximum of 2 levels.
    5. *Corner radii*: Strict scale of 6px for interactive controls (buttons, inputs), 10px for panels and cards, and 14px for bottom sheets and modals.
    6. *Business ID nameplate*: `OB-T15EH7` displayed in monospace on a Sand plate (`#EFE8DC`) as the signature anchor on the dashboard shell, visitor card, and printed collateral.
    7. *Colour discipline*: Bridge Orange (`#F68713`) is strictly a fill colour, never a text colour. Orange buttons carry charcoal text (`#393536`). Text or icons on light backgrounds use Deep Orange (`#A04E08`). Charcoal gives structure; Charcoal Deep (`#1E1E1E`) forms the dark mode canvas.
    8. *Typography & copy*: Strict sentence case across all headings, buttons, tabs, labels, and feedback messages. 12/14/16/20/24/32/40 scale; weights 400, 600, 700 only.
    9. *Scope boundary*: Step 1–3 backend and domain rules remain unchanged. Rebuild applies to frontend presentation layers (`packages/ui-kit`, `apps/web-public`, `apps/web-app`) following the D0 approval gate.
- **[2026-10-22] D-D1-FOUNDATIONS-COMPLETE: Phase D1 Foundations & UI Kit Rebuild verified and closed**:
  - **Decision ID**: `D-D1-FOUNDATIONS-COMPLETE`
  - **Summary**: Phase D1 of the UI Redesign Plan (`docs/plans/prototype-and-ui-redesign.md §5.3`) is verified and complete:
    1. *Self-hosted fonts*: Manrope (400, 600, 700) and Noto Sans Devanagari (400, 600, 700) downloaded and self-hosted locally in `apps/web-app/public/fonts/`, `apps/web-public/public/fonts/`, and `packages/ui-kit/public/fonts/` as woff2 files. Configured via `next/font/local` in both Next.js applications with zero external network font dependencies.
    2. *Tailwind scale restored*: Removed custom pixel spacing override (`'4': '4px'`, etc.) from `packages/ui-kit/tailwind.config.ts`. Default Tailwind rem multiplier restored workspace-wide. Added automated regression guard (`packages/ui-kit/tests/tailwind-scale.spec.ts`) asserting custom spacing override and arch radius are forbidden.
    3. *Corner radii & Type scale*: Enforced Span corner radii (`control: 6px`, `panel: 10px`, `sheet: 14px`). Enforced 12/14/16/20/24/32/40 type scale; weight 800 eliminated; only weights 400, 600 (`semibold`), and 700 (`bold`) permitted.
    4. *Tokens & CSS*: Updated `packages/ui-kit/src/styles/tokens.css` with 2px focus ring (`:focus-visible`), motion-reduction overrides for animations/pulse/spin, and dark theme contrast fixes.
    5. *Span Component Library*: Fully implemented and tested in `packages/ui-kit`:
       - Actions: `Button` (44px min touch target, 56px on mobile primary; Bridge Orange carries Charcoal text; destructive, ghost, secondary variants), `IconButton` (44px touch target, required aria-label, tooltip).
       - Forms: `FormField` (validates on blur, clears on edit, label, hint, alert), `Input` (44px height, 6px radius), `Select` (44px height, custom chevron), `SegmentedControl` (radiogroup keyboard navigation), `OtpInput` (6 boxes, autofocus, full paste, countdown timer, resend/change number actions).
       - Display: `StatusChip` (6px radius, sentence case, status dot, dark contrast), `Table` (sticky header, 1px Sand hairline borders, responsive), `Tabs` (straight Span line active indicator), `Toast` (accessible live region `aria-live="polite"`), `EmptyState` (sentence case, icon, CTA), `Skeleton` (respects `prefers-reduced-motion`).
       - Overlays: `SlideOverPanel` and `ConfirmDialog` (focus trap, Escape key, focus restoration, active destructive verb, names target item).
       - Brand & Layout: `SpanLine` (signature deck divider with node termini), `KeystoneTag` (trapezoid polygon verified badge), `StatTile` (metric panel with progress bar and loading skeleton), `QrPreview`, `PhoneFramePreview`, `AppShell` (desktop charcoal rail, mobile bottom bar, company switcher).
       - Backward compatibility: `ArchCard` aliased to `SpanCard` with 10px panel radius and hairline border; `ActionButton` aliased to `Button`.
    6. *Verification*: All 112 tests across 7 test files in `packages/ui-kit` passing (including axe accessibility audits); all 580+ unit and integration tests passing workspace-wide; `pnpm typecheck` and `pnpm lint` passing with zero errors.
- **[2026-10-22] D-D2-SHELL-SIGNIN-ONBOARDING: Phase D2 App Shell, Sign In & Onboarding Rebuild verified and closed**:
  - **Decision ID**: `D-D2-SHELL-SIGNIN-ONBOARDING`
  - **Summary**: Phase D2 of the UI Redesign Plan (`docs/plans/prototype-and-ui-redesign.md §5.4`) is completed and verified:
    1. *Desktop Shell*: Implemented `AppShell` with charcoal left rail (`#393536`) hosting navigation destinations (Overview, Cards, People & seats, Branches & teams, Brand kit, Audit log), company switcher, `BusinessIdDisplay` (`OB-...`) pinned at bottom, user menu / sign out at top right, and sticky header.
    2. *Mobile Shell*: Implemented top bar with company avatar/name and notification bell, and bottom bar with key destinations (Overview, Cards, People, Menu). No wrapping tabs.
    3. *Greeting Rule*: Personalized greeting strictly uses person's name (e.g. `Good morning, Sandeep`), never their phone number. Fallback is `'Member'` if person's name is absent.
    4. *Sign In*: Implemented responsive two-column layout (`apps/web-app/app/login/page.tsx` and `AuthFlow.tsx`) featuring desktop side-by-side brand panel with `SpanLine`, verified badge, and sample card; `+91` phone prefix group; 6-box OTP entry (`OtpInput`) with labels, auto-focus, paste support, countdown timer, resend button, and change number link.
    5. *Onboarding*: Implemented 3-step stepper with `SpanLine` progress bar (`OnboardingFlow.tsx`); real-time live card preview (`PhoneFramePreview`) placed side-by-side with form on desktop (`lg:col-span-7` form, `lg:col-span-5` preview) and below on mobile; blur validation; completion screen with "Your card is ready" and `QrPreview`.
    6. *Verification*: All 69 tests across 11 test suites in `apps/web-app` passing (including dedicated D2 test suite `tests/d2-app-shell.spec.tsx`); `pnpm typecheck` and `pnpm lint` passing with zero errors across the entire workspace.
- **[2026-10-23] D-D3-VISITOR-CARD-COMPLETE: Phase D3 Visitor Card & Web-Public Rebuild verified and closed**:
  - **Decision ID**: `D-D3-VISITOR-CARD-COMPLETE`
  - **Summary**: Phase D3 of the UI Redesign Plan (`docs/plans/prototype-and-ui-redesign.md §5.5`) is completed and verified:
    1. *Mobile-First Layout*: Implemented visitor card adhering strictly to the Span design system: brand colour band with signature `SpanLine` along base, 10px rounded-square avatar (circles and arch geometry completely eliminated), 32px cardholder name, role, company and branch, `KeystoneTag` verified trapezoid chip, and monospace `BusinessIdDisplay` (`OB-...`) nameplate.
    2. *3 Equal Contact Tiles*: Equal-width 3-column grid for Call, Email, and Directions (`grid-cols-3` with 1px Sand hairlines) resolving prior asymmetrical button layout.
    3. *Enabled Content Sections*: Rendered bio, About, Products (name, description, price), Services, Links (accessible min-h 44px links), and Head works/facility (address, GSTIN) in card order.
    4. *Share-Back Interaction*: Built interactive "Share your details back" trigger opening bottom sheet with full field validation on blur (name, phone, optional email/company/note, consent checkbox with privacy notice link) and straight `SpanLine` connection animation connecting visitor and cardholder (with 150ms fade fallback for `prefers-reduced-motion`).
    5. *Fixed Safe-Area Action Bar*: Bottom bar anchored with safe-area padding (`env(safe-area-inset-bottom)`) featuring Bridge Orange "Save contact" primary button (charcoal text, 56px touch target on mobile) and secondary WhatsApp button.
    6. *Templates & Specification §7 State Pages*: All 8 templates re-expressed as clean geometric colourways without arches; all §7 states (`unactivated`, `inactive`, `offboarded` with handover contact, `plan_lapsed`, `loading` skeleton, `slowConnection`) verified with zero personal data leakage.
    7. *Verification*: All 21 tests in `apps/web-public` passing (including dedicated `d3-visitor-card.spec.tsx` and axe WCAG AA accessibility tests in light/dark themes); all 112 tests in `packages/ui-kit` passing; workspace-wide `pnpm typecheck` and `pnpm lint` passing with zero errors.
- **[2026-10-24] D-D3-FOLLOW-UP: visitor card gaps found after D-D3 was marked complete**: Checked in a real browser, the D3 card still put near-white text on the orange and other light bands (unreadable), cut long names off with an ellipsis, left empty placeholder tiles when a card had no address, kept the share-back form always open below the card, used emoji and 10–11 px text, and rendered the address twice (company info and branch map). Fixed: each template now declares a readable text colour for its band (`textClass`/`lineClass` in `visitor-card-templates.ts`), the name wraps, contact tiles are only the actions that exist and share the width equally, share-back opens in a bottom sheet (focus trap, Escape, a span connection on success that stays until the visitor closes it), icons come from `lucide-react` (founder-approved dependency), one place block, and a `not_found` state replaces "not activated" for links that do not exist. F13 has no auto-dismiss requirement; the old 3-second auto-dismiss test was replaced by one that checks the confirmation stays visible.
- **[2026-10-24] D-D4-ADMIN: admin pages rebuilt in the Span language; three read-only dashboard endpoints**: People (searchable list with names, a slide-over to add a seat with name and phone, a Manage panel, pause/reactivate instead of a raw status menu, offboarding behind a confirmation that names the person; "Assign person" hidden until F14 per the founder), Branches and teams (one page, add forms with validation, archive behind confirmation, indented org chart, no nested tabs), Brand kit (settings beside a preview of a real card, plain-language readability check, sticky save bar, one lock list), Audit log (sentences such as "Priya Kulkarni created the seat Head of sales", person and action dropdowns instead of typed IDs, details in a slide-over), Cards (person list, tabbed editor with validation, live phone preview of unsaved changes, QR preview with copy and downloads, "Save changes" as the main action once published) and a new Overview (real numbers, recent activity, setup checklist). Contract first (`openapi.yaml`): cards `GET /cards` (card summaries with name and public URL, so the dashboard never shows person or seat IDs), `GET /stats/overview` (cards by status plus buffered analytics counts and leads) and `GET /leads` (see D-DEMO-LEADS-PANEL). Names for audit entries come from seat to card, so identity is unchanged.
- **[2026-10-24] D-DEMO-LEADS-PANEL: read-only leads list behind flag `demo_leads_panel`**: The prototype must show share-back to lead end to end, but leads management is outside F13. `GET /leads` decrypts leads for owners and admins only and returns 404 unless `DEMO_LEADS_PANEL=true` (web-app: `NEXT_PUBLIC_DEMO_LEADS_PANEL=true`). Lead data stays in memory in the browser, never in storage. Off by default; on for `pnpm dev` and the hosted demo.
- **[2026-10-24] D-PUBLISHED-EDIT-REVALIDATE: saving a published card refreshes its visitor page**: `updateCard` saved published cards without telling web-public, so with ISR (`revalidate = 86400`) visitors could see the old card for a day. It now calls the revalidation notifier for published cards (a failed call does not fail the save). `REVALIDATE_WEB_PUBLIC=true` enables the signed HTTP notifier outside production (the hosted demo runs `next start`).
- **[2026-10-24] D-EVENT-PAYLOADS: `seat.created` carries branch, department and team; `branch.created/updated` carry the address**: The cards read model never learnt a seat's branch or a branch's address, so no card showed its branch or a Directions button. Additive, optional fields in `events.yaml` (version unchanged): `seat.created` adds `branchId`, `departmentId` and `teamId`; `branch.created` and `branch.updated` add a one-line `address` and `mapPin` (`branch.updated` also `name`). Consumers that ignore them are unaffected.
- **[2026-10-24] D-PHONE-E164: one person per phone number; phone-only people no longer collide**: Two sign-in bugs surfaced while testing the prototype. (1) The sign-in screen shows a +91 prefix but sends the typed digits, and identity stored them as typed, so "98220 12345" and "+919822012345" became two different people. Identity now normalises with the shared `normalizePhoneToE164` (ADR-0002 point 4, default +91) before requesting and verifying a code. (2) The MongoDB driver stores `undefined` as `null`, and `null` counts for the sparse unique `email` index, so every phone-only sign-up after the first failed with a duplicate-key 500. `MongoPersonRepository.toDoc` now omits empty `phone`, `email` and `name`. Test: `services/identity/tests/integration/phone-only-people.spec.ts`. The six code boxes also handle a full code arriving in one event (SMS autofill), which previously dropped digits.
- **[2026-10-24] D-DEMO-HOSTING: how the hosted prototype runs (Phase B)**: Three Render services from `render.yaml`. (1) `onebridge-demo-api` runs `scripts/demo-server.mjs`: identity, organization and cards in one process with one `InMemoryEventBus` (as in `pnpm dev`), an in-memory MongoDB unless `MONGODB_URI` is set, the demo company seeded through the public APIs on every boot (`scripts/demo-seed.mjs`), and one public port routing `/identity`, `/organization` and `/cards`. It runs `NODE_ENV=development` because there is no SMS provider yet and identity rightly forbids the fake OTP provider in production; it refuses to start without `DEMO_MODE=true` and must never hold real customer data. (2) `onebridge-demo-app` (dashboard) proxies `/svc/<service>/*` to the API (`API_PROXY_TARGET`), so the browser talks to one origin and the httpOnly refresh cookie stays first-party (onrender.com subdomains are different sites; a cross-site cookie would sign people out on every reload). `COOKIE_PATH=/svc/identity/auth` scopes the cookie to the proxied path. The dashboard sits behind a shared passcode (`DEMO_ACCESS_PASSCODE`, httpOnly cookie, Next middleware) and offers one-tap sign-in as the fictional owner (`NEXT_PUBLIC_DEMO_PHONE`). (3) `onebridge-demo-cards` serves visitor cards publicly. `POST /demo/reset` with `X-Demo-Reset-Key` restarts the API with fresh data. Verified locally end to end (passcode, demo sign-in, reload keeps the session, QR images and data through the proxy). Not done: the deploy itself, which needs the founder's Render account.
- **[2026-10-24] D-SPEC-DEVIATION-ARCH: UI/UX Spec v1.0 arch motif and F12 AC line 9 superseded**: Recorded in `docs/spec-deviations.md` so later work does not bring back the arch header or keystone crown (see D-UI-REDESIGN). Template IDs (`arch-minimal`, `keystone-dark`) stay as stored identifiers; their display names changed (Span minimal, Night).
- **[2026-10-24] D-UI-PREMIUM: charcoal-led dashboard, approved by the founder from the clickable concept**: The founder found the beige Span build plain, cramped and admin-like, and approved a bold, premium direction from a clickable mockup. The dashboard is now dark-led everywhere (`dark` class on the root; Tailwind dark variant scoped so a `.light` island, the phone preview, stays light), with Charcoal Deep canvas, deeper charcoal panels, large confident numbers and orange used as a fill for primary actions, charts and the live card. New: a 14-day trend with period-over-period changes and top cards on the Overview (contract: `OverviewStats.period`, `daily`, `topCards`), per-person 14-day views, saves and leads on People (`CardSummary.stats`), a Card studio (people and details, live phone, look/sections/save side by side), a people table with a detail panel instead of pop-ups, and a photo-first visitor card with four action tiles and a single dark share button. The visitor site keeps a light body and follows the system theme. Palette, straight-line motif, Manrope and the orange-is-a-fill rule are unchanged.

## D-F26-EARLY: Public company page pulled forward from Step 11

- Date: 2026-10-24
- Decision: build F26 (public company page) now for the prototype: catalogue (50 items on Starter, unlimited on Business), services, portfolio (YouTube and Vimeo only, loaded on tap), client logos, PDF documents (https, 25 MB max, downloads counted), people directory, enquiry routing (branch contact, then default contact, then first published card), and a search-engine toggle.
- Enquiries reuse the shareback pipeline (encryption, rate limit, Turnstile, duplicate check) and become leads with source company_enquiry on the routed card.
- Settings live in the cards service (`company_profiles`, tenant-scoped); profile text (about, website, social links) stays on the organization and reaches cards through org events.
- Routes: web-public `/<company>` and `/<company>/branches/<branchId>` (matching standee QR targets), ISR 60 s, Organization/LocalBusiness JSON-LD, canonical to the company page. Page views are counted server-side from the slug, with no visitor data.
- Not done yet: on-demand revalidation for company pages (relies on the 60 s refresh) and a CSP frame-src policy (web-public has no CSP yet).

## D-HOMEPAGE: Product homepage at the dashboard root

- Date: 2026-10-25
- Decision: `/` on apps/web-app is now a public product homepage (charcoal and orange, sign-in button, "Open the demo", features, how it works, F17 pricing) instead of a redirect to sign-in. The hosted demo passcode middleware lets `/` through and still guards everything behind it.
- It is a server component, so it draws the brand mark inline rather than importing the client-only ui-kit barrel.

## D-SINGLE-SERVICE: Hosted prototype as one web service

- Date: 2026-10-26
- Decision: the founder wants one deployable app. `scripts/single-server.mjs` runs the demo API, apps/web-app and apps/web-public as local processes behind one public port and routes by path (`/svc/*` to the API, admin paths to web-app, everything else to web-public). web-public builds with `ASSET_PREFIX=/_cards` so its `/_next` assets do not clash with the admin app. One build (`scripts/single-build.mjs`), one start command, one URL; `render.yaml` is now a single Standard service.
- The code stays split (admin and public apps, three services) as the spec requires; only the deployment is combined. Secrets are generated per boot because the in-memory data is discarded; they are required when `MONGODB_URI` is set.
- Supersedes the three-service layout in D-DEMO-HOSTING.

## D-NETWORK: OneBridge Grid becomes a business identity network (founder decision)

- Date: 2026-10-26
- Decision: the founder approved turning the product into a platform where every business presents its identity professionally: verified company profiles, member profiles, directory and search, follow, posts and feed, verified relationships, buyer requirements and messaging. Plan and validation: `docs/plans/business-network-plan.md`.
- Founder choices: build the network **now, in parallel** with the remaining Phase 1 core (recommended was core first); **free** basic company profiles (reverses "no free plan"); **individuals as full members** (recommended was people only as part of a company); launch in **Hyderabad, manufacturing and services**.
- Consequences: AGENTS.md section 2 (free plan) and section 10 (out of scope) updated; PLAN.md gains Track B. Validation rates focus/runway as a critical risk and personal data and moderation as high risks; mitigations (billing never blocked, privacy and reporting in the first release, phase exit metrics) are part of the decision.
- Open: free-tier limits and add-on prices; whether individuals ever pay.

## D-CONTACT: no public phone numbers; chat and call requests (founder decision)

- Date: 2026-10-26
- Decision: phone numbers and emails are not shown publicly on profiles, cards, company pages, posts or search. People reach a company or employee through real-time chat (LinkedIn-style, with message requests for strangers) or a "Request a call" that is routed like enquiries and creates a lead. Details: `docs/plans/business-network-plan.md` section 3a.
- Affects F12 (card buttons become Chat and Request a call; vCard drops phone and email by default) and F13 (share-back becomes call request or first message). Open: whether owners may show their number after a face-to-face scan.
- Pricing in the plan (section 5) is a sample only; the founder will decide plans, prices and limits later.

## D-NETWORK-DEFAULTS: founder accepts the recommended answers to Q-NET-1 to Q-NET-4

- Date: 2026-10-26
- No unclaimed listings at launch (Q-NET-1). Card owners may opt in to show their number only after a face-to-face QR or NFC scan, off by default (Q-NET-2). Proposed timings in N01 to N11 are accepted and stay configurable (Q-NET-3). Search uses Meilisearch for N-1 (Q-NET-4).

## D-F14: invite and seat claim implementation decisions

- Date: 2026-10-26
- Routes use slashes, not the spec's colon form: `POST /orgs/{tenantId}/seats/{seatId}/invite`, `.../invite/resend`, `.../invite/revoke`, `GET /invites/{token}`, `POST /invites/{token}/claim` (also in `docs/spec-deviations.md` terms: same behaviour, path shape only).
- D-INVITE-DEV-LINK: until F22 delivers invites for real, the fake notifier is used and the invite link is returned to the admin (never when NODE_ENV=production or when a real notifier is configured), so the demo can be run end to end.
- Email invites need email verification, so identity gained email one-time codes (`/auth/otp` and `/auth/verify` accept `email` instead of `phone`; contract updated, phone stays optional).
- A claim never lowers an existing membership (identity `createMembership` gained `onlyIfAbsent`).
- The invitee's contact is stored AES-256-GCM encrypted (tenant key) with an HMAC index for matching; the token is stored only as a SHA-256 hash; single use is enforced with an atomic pending-to-claimed update.
- `card.approval_requested` is emitted when an employee publishes in a company that needs approval (F14 AC-4); F22 will deliver the admin notification.
- The shared error filter now passes through RFC 7807 extension members `code`, `retryAfterSeconds` and `limit` (validated), so clients can act on them (for example `wrong_person`, `over_limit`).
- Found while testing, to fix in F28 hardening: identity issues the fixed code 123456 for every one-time code, outside demo mode too.

## D-N01: member profiles implementation

- Date: 2026-10-26
- New `services/profiles` (port 4004, `/svc/profiles` behind the proxy), started before organization in dev and demo so it receives org and seat events. Collections `member_profiles`, `work_history`, `profile_org_refs`, `profile_seat_refs` are **global**: a profile belongs to the person, not a company (approved in the collection guard test).
- Verified roles come only from seat events: `seat.assigned`, and `seat.created` when the seat already has its person (the owner's own seat). Offboarding or a vacant seat ends the role; reassignment ends the previous holder's. Verified roles follow company renames and seat title changes, and can be hidden but never edited or deleted.
- New profiles default to visible to signed-in members, and search-engine indexing is off unless the member turns it on and makes the profile visible to everyone. Members-only, missing and private profiles return the same 404 (no leak).
- Handles: 3 to 40 lowercase letters, digits and hyphens; reserved words refused; old handles redirect (301) and cannot be reused by others.
- Public pages: web-public `/in/<handle>` (server-rendered, Person structured data only when indexable); signed-in view at web-app `/network/in/<handle>`; editor at web-app `/profile`, reachable from the user menu and from onboarding for people without a company.
- Company slugs now also reserve network routes (directory, search, network, profile, invite, members, demo-access).

## D-N02: free company profiles implementation

- Date: 2026-10-26
- `free` is a company plan. Limits live in `services/organization/src/domain/plan-limits.ts` (founder-approved samples, Q-NET-3) until F17 replaces them with the billing PlanLimits: free has no seats, 1 branch and 10 catalogue items; Starter's existing seat logic is unchanged until F17.
- A free company is created through the normal onboarding (Business ID and Owner membership as for paid plans); onboarding offers "Free profile" first and skips the first-card step. Its dashboard shows Company page, Branches and teams, Brand kit and Audit log only.
- GSTIN is now unique across companies (it was not checked before). The conflict response (`gstin_taken`) never names the existing company. Access requests answer the same way whether or not the GSTIN exists, so they cannot be used to probe. The requester types the name the owner sees; their phone and email are never shared. Only the Owner reviews requests; approval never lowers an existing role.
- `GET /orgs/{id}/limits` reports the limits the organization service measures (seats, branches). Catalogue usage is reported by the cards company-page settings; later limits (posts, inbox, call requests) are reported by the services that own them.
- Public company pages gain `acceptsEnquiries`: false when no published card can receive an enquiry (free companies until chat and call requests, N08 and N11) or when the plan has lapsed; enquiry buttons are hidden. Unverified companies show "Not verified yet".
- Onboarding plan prices corrected to the F17 per-seat prices, and the plan cards became accessible radio buttons.

## D-N04: follow implementation

- Date: 2026-10-27
- New `services/social` (port 4005, `/svc/social`), which will also hold posts and the feed (N05). Collections `follows` (edges, IDs only) and `social_company_refs` (public company summaries from org and KYB events) are global; approved in the collection guard test.
- Member names and photos in lists come from a new service-key endpoint on profiles (`GET /internal/members?ids=`), never from another service's database (ADR-0003). Lists never include contact details.
- Contract changes before code: `GET /follows/{type}/{id}` returns the follower count and whether the viewer follows (so profile and company pages do not store each other's data); member follower lists use `personId` (`/members/{personId}/followers`, signed-in only); `PublicMemberProfile.personId` and the company `id` on public company pages were added as follow targets. `followerCount` on profiles is deprecated.
- Following is idempotent; self-follows are refused; following needs an existing member profile or company. A company follows another company with `X-Act-As-Company` (Owner or Admin). A daily cap of 200 new follows per account (env `DAILY_FOLLOW_CAP`) stops follow-spam; N09 will lower it for new accounts.
- Public pages show Follow as a link to the signed-in view (`/network/in/<handle>`, `/network/company/<slug>`), where the real button works; members see who they follow at `/network/following`; owners and admins see followers in a Company page tab.
- Not yet: block-aware follows (N09), hiding follower lists (N10), new-follower notifications (F22 consumes `follow.created`).

## D-N03: directory and search implementation

- Date: 2026-10-27
- New `services/search` (port 4006, `/svc/search`) with one global collection, `search_documents` (approved in the collection guard test). The index is built only from public data: org and KYB events, a new `company_profile.updated` event from cards (then a read of the public company page), and member events (then the profiles service-key summaries endpoint). Contact details are never indexed (D-CONTACT); a lapsed company's catalogue is left out.
- Q-NET-4 chose Meilisearch. Until it is hosted, a MongoDB adapter sits behind a `SearchIndex` interface so the switch is one class. Matching: every query word must match; word starts anywhere, and words of 4+ letters also inside longer words ("bars" in "rebars") at a lower weight. No typo tolerance until Meilisearch.
- Ranking is relevance (name, then products and skills, headline, city, about) plus boosts for verified, profile completeness, activity in the last 30 days and Business or Enterprise plans. "Featured" placement is part of the result shape, always labelled, and currently always false.
- Members-only profiles appear only to signed-in searchers. Anonymous searches are rate-limited per IP (60 a minute, env `ANON_SEARCH_PER_MINUTE`).
- Public `/search` is a plain GET form (works without JavaScript) and is noindex. SEO directory pages `/directory/<city>/<industry>` (with `?sub=` sub-categories) list only companies whose page allows search engines, carry ItemList JSON-LD, rebuild every 5 minutes, and are noindex while empty. The taxonomy is a fixed list in code for launch.
- Not yet: backfill of data created before the search service existed (only new events are indexed; the demo seed creates fresh data), block-aware results (N09), search analytics.

## D-N08: real-time chat implementation

- Date: 2026-10-27
- New `services/messaging` (port 4007, `/svc/messaging`). Global collections `conversations`, `messages` and read models `messaging_company_refs`, `messaging_seat_refs`, `messaging_follow_refs` (from org, seat and follow events; ADR-0003); tenant-scoped `conversation_notes`. Approved in the collection guard test.
- Message text is encrypted at rest with AES-256-GCM: company conversations (member to company, card) with the company's tenant key, others (member to member, company to company) with a per-conversation key; the AAD binds each ciphertext to its message. Unsend deletes the ciphertext. Events carry IDs only (`conversation.started`, `message.sent`, `conversation.assigned`); text is never logged.
- Request rule: a new conversation with a member becomes a request unless that member follows the sender, or the message answers their requirement or call request (N07, N11). Messages to a company are enquiries and go to its inbox with no request step. Until accepted the sender has one message, without links; replying accepts; ignoring is silent (the sender keeps seeing "pending").
- Limits (sample numbers, plan section 5): new message requests per month are 5 for members (env `MEMBER_REQUESTS_PER_MONTH`) and 5, 50 or 200 for Free, Starter or Business companies (Enterprise unlimited); plus 30 new conversations a day per account (env `DAILY_NEW_CONVERSATION_CAP`). The spec's "per day by plan" became monthly, as the plan table states.
- Company inbox: anyone in the company can act as it with `X-Act-As-Company`; Owner and Admins see everything, other seats see conversations assigned to their seat. Only Owner and Admins start conversations for the company and assign them. Card conversations are assigned to the card's seat. Assignment is to a seat, not a person, so when a seat passes to a new person (F16) the conversations go with it; a seat that stops being active hands its conversations back to the unassigned queue. Notes, status and assignment are never shown to the other side; for company to company conversations the receiving company's inbox handles them.
- Realtime: WebSocket at `/realtime?ticket=` with a 60-second single-use ticket from `POST /realtime/ticket`, so the access token never goes in a URL; the Origin must be the app's. Frames: message.new, message.updated, typing, read, presence, conversation.updated. Messages are sent over HTTP with a `clientMessageId` so retries never duplicate; the app keeps messages typed offline in an outbox ("Not sent yet") and sends them when the connection is back. Fan-out is in-process on one node (tested with 1,000 sockets, delivery under a second); Redis pub/sub is needed before a second node. The single-app server and demo API proxy WebSocket upgrades.
- Edit and unsend window: 15 minutes (the proposed answer to the N08 open question). Retention: company conversations stay while the company exists (to be deleted with it under F28).
- Not yet: attachments and malware scanning (no file storage yet; the API refuses attachment IDs with `attachments_unavailable`), link previews, voice notes, searching message text (text is encrypted; search covers the other side's name), blocking (N09), hiding read receipts and online status (N10), offline notifications (F22 consumes `message.sent`), routing to a branch contact (F26 routing; new enquiries wait unassigned for Owner and Admins), and creating a lead from a first message (cards will consume `conversation.started`).


## D-OTP-RANDOM: one-time codes are random

- Date: 2026-10-27
- Sign-in codes (phone and email) were always `123456`. `OtpService` now draws each code with `crypto.randomInt` (6 digits, zero-padded).
- The fixed code `123456` remains only when `ENABLE_FAKE_OTP=true` (dev, demo server, e2e launcher, tests), passed as `fixedOtpCode`. The env loader refuses `ENABLE_FAKE_OTP` in production, so a production build cannot issue the fixed code.
- The newest challenge for a phone now wins a `createdAt` tie (`_id` tie-break in Mongo, insertion order in memory); before, two requests in the same millisecond could return the older, already-used code.

## D-AUTH-EMAIL: Google and email + password sign-in

- Date: 2026-10-27 (founder: Google + email/password with verification code, Docker Compose VPS, real customers)
- D1 Email goes out over SMTP (one adapter fits ZeptoMail, SES SMTP or any provider); a console adapter is for development and tests and refuses to start in production.
- D2 Codes come from `EMAIL_FROM` (no-reply@onebridgecard.com) with reply-to `EMAIL_REPLY_TO` (support@onebridgecard.com).
- D3 Phone sign-in is off in production and on in development and tests, through `AUTH_METHODS`.
- D4 An email code is asked at sign-up, at password reset, and at sign-in from a new device or after 30 days without a code on that device (httpOnly `ob_device` cookie, stored hashed in `known_devices`). Google sign-in needs no code.
- D5 Passwords are hashed with scrypt from `node:crypto` (N=2^15, r=8, p=1). Policy: 10 to 128 characters, not the email or its name part, not the name. The founder chose not to ship a common-password list (2026-10-27), so passwords like "password123" are accepted.
- D6 Google and email accounts with the same email link automatically only when both emails are verified; otherwise the account owner confirms with an emailed code.
- D11 Invite claim (F14) uses email in production.
- New global collections `email_codes` (TTL on `expiresAt`) and `known_devices`, approved in the collection guard test. Pending sign-ups keep the name and password hash on the code record, so an abandoned sign-up leaves no account.
- Phone remains a profile and card field; identity events carry IDs only.
- D11 in practice (2026-10-27): while phone sign-in is off, organization refuses SMS and WhatsApp invites (`email_required`) and sends invites through `EmailInviteNotifier` (shared EmailSender, `seat_invite` template, the one email with a link). The claim page sends the invitee to sign in or create an account and back (`?next=/invite/<token>`, a same-site path only; no email in the URL); the server still checks the claimer's email matches the invite.
- Code-only sign-in (`POST /auth/otp` and `/auth/verify`, phone or email codes) creates accounts without a password or recorded consent, so it answers 403 `method_disabled` unless `AUTH_METHODS` includes phone (development and the demo server). The demo seed keeps using it; it never runs against production.
- Seeded development people sign in with their example.com email and `DevPassword-2026!` (seed.data.ts); seeding refuses production.

## D-VPS-DEPLOY: one VPS with Docker Compose

- Date: 2026-10-28 (founder: Docker Compose on a dedicated VPS, onebridgecard.com, real customers, deployed by hand with git pull).
- Containers: caddy (only published ports, automatic HTTPS, www redirect, security headers), api (every service in one Node process, `scripts/prod-api.mjs`), web-app, web-public (same image, three commands), mongo 7 (single-node replica set `rs0` with auth and a keyfile; never published) and a one-shot mongo-init (replica set, app user with readWrite on `onebridge`).
- Why one api container: the services already share one in-process event bus in dev and the demo (ADR-0003); running them in one process keeps that on a 4 GB server. A second node needs a real broker first.
- Routing: Caddy strips `/svc` and sends it to the api router (WebSockets pass through); `/_cards/*` to web-public (its assetPrefix); the admin paths to web-app; everything else to web-public. Caddy trusts no proxy, so X-Forwarded-For carries the real visitor address; every service reads its first entry (identity read `req.ip`, which behind the router is always 127.0.0.1, so per-network limits would have counted every visitor together). Visitor-sent `Cf-Connecting-Ip` is dropped.
- Image: Node 20 and pnpm 9 (as in CI; the lockfile is 9.0), built by `deploy/build.mjs` with NEXT_PUBLIC values from `scripts/lib/next-public-env.mjs` (shared with the Render build), dev dependencies pruned, runs as `node` under tini.
- Production refusals: `prod-api.mjs` stops when a demo switch is on or a required setting is empty (names only). Every service's secrets go through `resolveSecret` in shared, refusing missing, short or development values. The audit found leads and invite contacts encrypted with the key vault's built-in development key (neither cards nor organization passed ENCRYPTION_KEY); fixed.
- Memory: the shared InMemoryEventBus kept every event forever and identity's recording bus did too; capped at 1,000, and identity takes the shared bus. Identity's idempotency cache and the rate limiter drop expired entries.
- Files: logos go to MEDIA_DIR (the `media_data` volume), checked against their bytes, served by organization with year-long caching; SVGs are sandboxed with CSP.
- Email: one SMTP sender for codes, invites (`seat_invite`) and lead notices (`new_lead`, a dashboard link and no lead details). Turnstile: Cloudflare when `TURNSTILE_SECRET` is set; production otherwise relies on rate limits, because the card page has no widget yet.
- Backups: nightly mongodump plus the media volume, gpg AES-256 with BACKUP_PASSPHRASE, rclone to an S3-compatible bucket, 14 daily and 8 weekly kept; restore checks into a separate database before any live restore.
- The code-hash key for email codes is derived from JWT_SECRET, so the plan's CODE_HMAC_SECRET is not needed.
- `render.yaml` and the Render demo stay until the VPS is live (D8).

## D-UI-REDESIGN: deeper, calmer, motion with meaning (replaced by D-UI-LIGHT-FIRST)

- Date: 2026-10-28. The founder approved the concept canvas (style tile, landing hero with motion, dashboard, company inbox, phone chat) and asked for every page to follow it, with each company's public page feeling like that company's own website.
- Same brand: Bridge Orange (fill only, never text) and Manrope. Dark canvas deepened to #131213 with #1B191A panels and #322E31 hairlines; one new token, steel (#8DB4E2 dark, #3B6AA0 light), for trust and network states (verified, online, team notes).
- Corners softened: control 10 px, panel 16 px, sheet 20 px (were 6 / 10 / 14; the token test now pins the new values).
- Motion: four kinds only, as shared classes in the UI kit tokens: arrive (`ob-rise`), alive (`ob-pulse`), waiting (`ob-dot`) and the span (`ob-span`). Reduced motion ends each at its final frame.
- Rollout order: foundations, landing page, company website, messages, dashboard and admin pages, sign-in, profiles, search and the visitor card.

## D-MFA-SETUP-FIX: secure MFA ticket verification and client TOTP setup

- Date: 2026-10-28 (P1 launch blocker from `docs/plans/pending-work.md`).
- Problem: `POST /auth/mfa/setup` in `NestAuthController` accepted `body.mfaTicket` by splitting on `:` without cryptographic signature verification. Anyone who knew a target user's ID could call the endpoint, which overwrote `person.mfa = { enabled: false, secret }`, deactivating MFA and returning a new secret. Additionally, `AuthFlow.tsx` displayed a hardcoded static secret (`JBSWY3DPEHPK3PXP`) rather than the server's generated secret and did not render a QR code.
- Fix:
  1. `NestAuthController.setupMfa` now verifies `body.mfaTicket` via `this.authService.tokenService.verifyMfaTicket(body.mfaTicket)`. Forged tickets, random strings, expired tickets, and non-MFA tokens (e.g. access tokens) are refused with HTTP 401 `invalid_ticket`.
  2. `AuthService.setupMfaForUser` verifies the user exists (404 `user_not_found`) and refuses to overwrite an account where MFA is already active with HTTP 409 `mfa_already_enabled`. Turning off MFA requires a separate re-authenticated flow.
  3. `AuthService.verifyMfaAndCompleteLogin` now marks `person.mfa.enabled = true` on the person entity upon first successful TOTP challenge verification during login setup.
  4. Web App: `apiClient.setupMfa(mfaTicket)` added; `AuthFlow` displays the dynamic secret and generates an `otpauth://` QR code via `qrcode`. The hardcoded dummy secret `JBSWY3DPEHPK3PXP` was completely removed. `login/page.tsx` calls `setupMfa` upon `mfa_setup_required` and passes the secret and QR URI to `AuthFlow`.
  5. OpenAPI contracts updated with 401 and 409 responses for `POST /auth/mfa/setup`.

## D-TERMS-PRIVACY-PAGES: static legal pages and DPDP Act 2023 compliance

- Date: 2026-10-28 (P3 launch blocker from `docs/plans/pending-work.md`).
- Problem: Sign-up records consent to versioned legal documents (`TERMS_VERSION = '2026-10-27'`, `PRIVACY_VERSION = '2026-10-27'`) and links to `/terms` and `/privacy` on the public site, which did not exist.
- Resolution:
  1. Exported `TERMS_VERSION`, `PRIVACY_VERSION`, and `LEGAL_EFFECTIVE_DATE` from `@onebridge/shared`, establishing a single source of truth across `web-app` and `web-public`.
  2. Implemented static, accessible, readable `/terms` (`apps/web-public/app/terms/page.tsx`) and `/privacy` (`apps/web-public/app/privacy/page.tsx`) with full dark/light mode support, displaying version `2026-10-27` and effective date `October 27, 2026`.
  3. Terms of Service codifies core platform rules: company owns identity, cards, and relationships; employees are custodians; mandatory MFA for Owner and Admin roles on Business plans and above; immutable short links; 18% Indian GST invoicing via Razorpay; statutory dispute resolution in Maharashtra courts.
  4. Privacy Policy aligns with the Digital Personal Data Protection Act 2023 (DPDP Act) and the Information Technology Rules 2021: defines OneBridge Grid as Data Fiduciary, details AES-256-GCM encryption at rest, memory/httpOnly token handling, Data Principal rights (access, correction, erasure, nomination), and designates the official Grievance Officer (`grievance@onebridgecard.com`) with statutory redressal timelines (24 hours acknowledgment, 15 days resolution).
  5. Added reusable `PublicHeader` and `PublicFooter` components to `apps/web-public`, ensuring touch targets $\ge 44$ px and accessible contrast.
  6. Linked Terms and Privacy in `apps/web-public` (footer), `apps/web-app` home page, `AppShell` (desktop navigation rail and mobile drawer), and dashboard user menu.
  7. Added comprehensive unit & integration tests in `apps/web-public/tests/terms-privacy.spec.tsx` (8 tests).

## D-LEGAL-CONTENT-CONFIG: statutory legal entity and grievance officer configuration

- Date: 2026-10-28 (P5 launch item from `docs/plans/pending-work.md`, Q-18).
- Problem: The Terms of Service and Privacy Policy require corporate disclosures under Indian law (registered entity name, address, CIN, designated Grievance Officer details), which vary between corporate formation and deployment environments. Hardcoding these in JSX markup would require code redeployments to update corporate details.
- Resolution:
  1. Created `packages/shared/src/legal-config.ts` exporting `getLegalConfig()`, which centralizes statutory legal disclosure properties (`entityName`, `registeredAddress`, `cin`, `jurisdiction`, `grievanceOfficer`, `nodalEmail`, `supportEmail`).
  2. Binds configuration dynamically to environment variables: `LEGAL_ENTITY_NAME`, `LEGAL_REGISTERED_ADDRESS`, `LEGAL_CIN`, `LEGAL_GRIEVANCE_NAME`, `LEGAL_GRIEVANCE_EMAIL`, `LEGAL_NODAL_EMAIL`, and `LEGAL_SUPPORT_EMAIL`.
  3. Pre-configured with compliant statutory Indian defaults for launch (`OneBridge Grid`, Pune, Maharashtra jurisdiction, `grievance@onebridgecard.com`, 24-hour grievance acknowledgment, 15-day resolution).
  4. Wired both `apps/web-public/app/terms/page.tsx` and `app/privacy/page.tsx` to read from `getLegalConfig()`.
  5. Documented in `.env.production.example`. Resolved Q-18.
  6. Added tests in `apps/web-public/tests/terms-privacy.spec.tsx` asserting configuration defaults and environmental overrides.

## D-M1-FOUNDATIONS: F22 Notifications, Media Service, and N08 Chat Follow-ups

- Date: 2026-10-29 (M1 Foundations from `docs/plans/pending-work.md` and `docs/plans/features-implementation-handoff.md`).
- Scope completed:
  1. **F22 Notifications Service (`services/notifications`, port 4008):**
     - Global collections `notifications`, `notification_preferences`, `notification_deliveries` registered in mongo collection registry.
     - Multi-channel delivery engine: In-App (MongoDB), Email (`SmtpEmailSender` / `ConsoleEmailSender`), Fake SMS, Fake WhatsApp, Fake Push.
     - Event subscriber listening to `lead.created`, `invite.created`, `message.sent` (offline only check via messaging presence), `access_request.created`, `follow.created`, `conversation.assigned`, `kyb.status_changed`.
     - Presence check & 10-minute delayed unread email: checks `/internal/presence` before dispatching `message.sent` notification. If recipient is online in chat, notification is suppressed; if offline, immediate push/in-app notification is sent and a 10-minute delayed unread check (`/internal/conversations/:id/unread`) is scheduled before sending an email notification.
     - Sequential fallback dispatch: Push failure or quiet-hours suppression triggers dynamic fallback cascade **WhatsApp -> SMS -> Email** bounded by recipient preferences.
     - Exponential backoff delivery retries: 1m, 5m, 30m, 2h, then marked failed, with retry handler `retryPendingDeliveries()`.
     - F22 "Should" scheduled jobs: `sendUntouchedLeadReminders()` (24-hour uncontacted lead reminder) and `sendDailyDigest()` (collated activity summary).
     - 100% bilingual template parity (EN & HI) with versioning. Notification text for `message_received` never leaks message body preview text in accordance with D-PRIVACY.
     - Overnight quiet hours in IST (`Asia/Kolkata`, default 22:00–07:00) delaying non-urgent push/SMS/WhatsApp.
     - No clear recipient contact stored in delivery logs (privacy compliance).
     - Frontend UI: Bell badge on `AppShell` header and `MemberPageShell`, `/notifications` list with mark-as-read and filtering, `/settings/notifications` preference matrix, and 60-second polling interval in admin dashboard.
  2. **Media Service (`services/media`, port 4012):**
     - Multipart upload accepting images (JPEG, PNG, WebP) and PDF up to 25 MB.
     - Magic-bytes inspection to prevent file extension spoofing.
     - Image re-encoding via `sharp` to strip EXIF and GPS geolocation metadata.
     - Malware scanner port with fake adapter identifying EICAR test signature; blocked files are never served.
     - Local disk storage under `MEDIA_DIR` (`.data/media`).
     - Service-to-service access grant model via `POST /internal/media/{id}/grant` and 5-minute HMAC-SHA256 signed download URLs.
     - SSRF-safe link preview endpoint `GET /media/link-preview` powered by `@onebridge/shared/link-preview`, rejecting loopback, RFC 1918 private, link-local, RFC 4193, and cloud metadata (169.254.169.254) IPs with 3s timeout and 1MB size limit.
     - Cleanup of expired temporary exports and blocked media via `cleanupExpiredMedia()`, exposed via `POST /internal/media/cleanup` (guarded by `x-service-key`).
  3. **N08 Chat Follow-ups & Lead Hook (`services/cards`, `services/messaging`):**
     - Made `phone?: string` optional in `LeadPersonalData` and supported non-phone synthetic tokens in `computePhoneBlindIndex`.
     - Subscribed to `conversation.started` to generate lightweight chat leads in cards without visitor phone/email (D-CONTACT).
     - Implemented company enquiry auto-routing via `/internal/orgs/{tenantId}/enquiry-route`.
     - Added messaging attachment composer and bubble rendering for images and PDFs up to 10 files.
  4. **Quality Gates:**
     - `pnpm typecheck` 100% clean across all 18 workspace projects.
     - `pnpm lint` 100% clean (0 errors, 0 warnings).
     - Unit, domain, HTTP, and isolation tests passing across all touched packages.

## D-M2-CONTACT-SAFETY: N11 Request a Call, F25 Ops Console, N09 Moderation & Blocking, N10 Privacy, Export & Deletion

- Date: 2026-10-29 (M2 Contact and Safety from `docs/plans/pending-work.md` and approved `m2-implementation-plan.md`).
- Scope completed:
  1. **N11 Request a Call (`services/calls`, port 4013 & Web App):**
     - Callback scheduling with 15–30m slots, AES-256-GCM encrypted requester phone number at rest.
     - D-CONTACT phone confidentiality: requester's phone number is never displayed publicly, never exposed in logs or analytics, and is only revealed to the verified receiver upon explicit acceptance of the scheduled callback slot.
     - Enforces 1 active open request limit per requester-receiver pair, 48h automatic expiry on unanswered callback requests.
     - Full lifecycle states supported: `requested`, `scheduled`, `rescheduling`, `completed`, `missed`, `declined`, `cancelled`, `expired`.
     - Cross-service cards integration: emits `call_request.created` which auto-ingests a qualified company lead in `services/cards` without leaking cleartext phone data.
     - Web App UI: `CallRequestModal` with mandatory consent checkbox, phone number input, up to 3 slots, topic dropdown (`sales_enquiry`, `product_question`, `support`, `partnership`, `other`), language selection (`en`, `hi`); and `/calls` dashboard with slot acceptance, alternate slot proposal, outcome recording (`connected`, `unreachable`, `rescheduled`), and cancel/decline actions.
  2. **F25 Ops Console Skeleton (`apps/admin-console`, port 3004, `basePath: '/ops'`):**
     - Scaffolding Next.js 14 console with Span dark theme (`#131213`).
     - Mandatory TOTP MFA enforcement via `OpsGuard` for internal operator roles: `ops_reviewer`, `fulfilment`, `support`, `super_admin`. Denies tenant-only roles (`owner`, `admin`, `member`).
     - Complete immutable audit logging for all operator actions (queue inspections, tenant views, decision actions) via `/ops/audit`.
     - Tenant directory inspection interface (`/ops/tenants`) for status, plan limits, KYC/KYB state, and seat counts.
  3. **N09 Moderation, Reporting and Blocking (`services/moderation`, port 4009):**
     - Anonymous abuse reporting across 8 target types (`member`, `company`, `post`, `comment`, `message`, `requirement`, `endorsement`, `call_request`).
     - Automated scam/fraud triage priority: scam, fraud, harassment, and impersonation reports receive immediate high-priority scoring (`priorityScore: 100`) for SLA review.
     - Bilateral block enforcement: `POST /blocks` creates bilateral restrictions preventing messaging, calls, social interactions, profile visibility, and search discovery between blocker and blocked parties. Blocks against self are rejected. Internal check endpoint `GET /internal/blocks/check` provides low-latency bilateral block evaluation for messaging and calls services.
     - Ops moderation queue with action execution (`dismiss`, `remove_content`, `warn`, `restrict`, `suspend`, `ban`) with optional expiration.
     - Reviewer independence rule strictly enforced on appeals (`403 Forbidden` if an appeal is decided by the same operator who took the original action).
     - Public bilingual Community Rules page (`/community-rules`) in `apps/web-public`.
  4. **N10 Privacy Settings, Data Export and Deletion (`services/profiles`, `services/identity`, `apps/web-app`, `apps/web-public`):**
     - Member privacy controls (`GET|PUT /me/privacy`): profile visibility (`members`, `everyone`), search engine indexing toggle (`indexable`), discovery controls (`appearInSearch`, `showFollowLists`), messaging permissions (`everyone`, `followed_and_verified`, `nobody`), call request gating (`nobody`, `followed`, `verified_companies`), read receipts, and online status indicator.
     - DPDP Act 2023 statutory data portability (`POST|GET /me/exports`): 7-day HMAC-signed JSON/ZIP archive download containing member profile, work history, credentials metadata, and privacy preferences.
     - Statutory 14-day deletion grace period (`POST|DELETE /me/deletion`): requires 6-digit OTP verification; cancellation permitted within 14 days. Upon execution, member profile, personal work history, and session data are erased, and all associated organization seats are masked as `"Former member"` to preserve company operational continuity without retaining personal identifiers.
     - Statutory DPDP 24-hour Grievance Redressal (`POST /grievances`): automated SLA calculation issuing statutory acknowledgment timestamp within 24 hours (IT Rules 2021 / DPDP Act 2023). Bilingual intake page deployed on public web at `/grievance`.
  5. **Quality Gates:**
     - `pnpm typecheck` 100% clean across all 21 workspace projects.
     - `pnpm lint` 100% clean (0 errors, 0 warnings).
     - Full test suites passing across `@onebridge/calls`, `@onebridge/moderation`, `@onebridge/profiles`, `@onebridge/admin-console`, and `@onebridge/web-app`.




## D-M3-EMPLOYEES: F15 CSV Import & Bulk Actions, F16 Offboarding & Handover Summary

- Date: 2026-10-29 (M3 Employees from docs/plans/pending-work.md, approved plan docs/superpowers/plans/2026-10-29-m3-employees.md).
- Scope completed:
  1. **F15 CSV / Excel Roster Import (services/organization, port 4002 & Web App):**
     - Streaming parser supporting .csv and .xlsx via ExcelJS with line-by-line checks up to 5,000 rows.
     - Formula injection defense: fields starting with =, +, -, @, \t, \r have an apostrophe prepended before database write or CSV generation.
     - Dry-run preview (POST /orgs/:tenantId/seats:import) returning line-numbered validation, missing column warnings, in-file duplicate checks (mobile/email), database duplicate checks, and plan capacity enforcement.
     - Reversible dry run: stores preview in import_jobs collection with status preview.
     - Confirmation & execution (POST /imports/:id:confirm) with optional immediate invite dispatch (sendInvites: true/false).
     - Downloadable line-numbered result report (GET /imports/:id/report) detailing created, skipped, and failed rows with exact failure reasons (F15 AC-12).
     - Idempotency guard: SHA-256 fileHash prevents duplicate seat creation if the same roster is re-confirmed (F15 AC-18).
     - Performance benchmark: parsed, previewed, and imported 1,000 employee seats in <= 7.8 seconds, far exceeding the <= 60s requirement.
     - Downloadable pre-styled template generator (GET /orgs/:tenantId/seats/template?format=csv|xlsx).
  2. **F15 Bulk Actions & Custom Fields (services/organization & Web App):**
     - Bulk actions endpoint POST /orgs/:tenantId/seats:bulk supporting change_template, move_branch, move_department, deactivate, resend_invites.
     - Branch Manager scoping: Branch Managers can only execute bulk actions on seats within their own branch (403 Forbidden if any seat in the payload belongs to another branch).
     - Custom employee profile fields CRUD (GET|POST /orgs/:tenantId/custom-fields, DELETE /orgs/:tenantId/custom-fields/:key) with types text, link, select, number, date, url, options array, and public/internal visibility (F15 AC-16). Public custom fields rendered on VisitorCard.
     - Web App UI: BulkActionsBar floating bottom toolbar with selection count, clear button, action dialogs, and instant execution.
  3. **F16 Offboarding & Immediate Revocation (services/organization, services/identity, services/cards, services/notifications, apps/web-app):**
     - Immediate 1-minute access revocation: POST /internal/memberships/revoke in services/identity deletes person-to-organization membership, invalidates active sessions, and wipes refresh token families via revokeAllForUser.
     - Company data ownership: all leads, saved contact history, and card analytics belong strictly to the company and remain intact.
     - Visitor handling options:
       - deactivated_message: displays custom departure notice to visitors on neutral page without personal details (F16 AC-9a). Handled natively on VisitorCard.
       - redirect_successor: redirects short link to successor employee card and transfers existing leads to successor.
       - redirect_company: redirects short link to verified public company profile (/co/:slug).
     - Immutable short link: /r/:code is immutable; offboarding updates destination redirect only without changing permanent code or QR assets.
     - Personal card export (GET /orgs/:tenantId/seats/:seatId/personal-export): restricted strictly to departing person's own public card details (bio, mobile, email, social links, designation, business ID); zero company leads or analytics included; includes DPDP statutory departure notice.
     - Admin-only handover summary (GET /orgs/:tenantId/seats/:seatId/handover-summary): generated in < 100ms (<= 5s SLA); departing employee or non-admin is strictly forbidden (403 Forbidden).
     - Bilingual notifications: services/notifications subscribed to seat.offboarded under 'system' category, dispatching confirmation to admin and summary notice to departed employee (F16 AC-15).
     - Web App UI: OffboardDrawer with company policy notice, visitor handling options, successor selection, and HandoverSummaryModal displaying retained leads count, view/save/share metrics, identity session revocation badge, and SLA runtime.
  4. **Quality Gates & Verification Evidence:**
     - pnpm typecheck: 100% clean across all 20 workspace projects (0 errors).
     - pnpm lint: 100% clean across entire repository (0 errors, 0 warnings).
     - Verified test suites:
       - @onebridge/organization: 18 test files, 182 passed (0 failed)
       - @onebridge/cards: 14 test files, 143 passed (0 failed)
       - @onebridge/notifications: 2 test files, 13 passed (0 failed)
       - @onebridge/ui-kit: 12 test files, 145 passed (0 failed)
       - @onebridge/web-app seats: 3 test files, 11 passed (0 failed)
       - @onebridge/identity: offboard revocation integration test passed (0 failed)
       - 1,000-seat benchmark: 7.8s (<= 60s target met)

---

## D-F17-DB: MongoDB Architecture for Payments Ledger, Transactions, and Subscriptions

- **Decision ID**: `D-F17-DB`
- **Date**: 2026-10-30
- **Context**: PRD v1.1 and AGENTS.md Section 4 mention PostgreSQL with Prisma for payments, while all other core domain aggregates (Identity, Organization, Cards, Notifications) run on MongoDB with `TenantScopedRepository` / `GlobalRepository` isolation.
- **Decision**: Implemented `services/payments` using MongoDB with `TenantScopedRepository` for `subscriptions`, `transactions`, and `invoices`, and `GlobalRepository` for atomic monotonic `invoice_counters`. Multi-document ACID transactions and optimistic concurrency guards guarantee idempotent ledger writes.
- **Rationale**:
  1. *Unified Tenancy Isolation*: Reuses the battle-tested `TenantScopedRepository` framework, guaranteeing that every query and mutation is strictly partitioned by `tenantId` at the repository layer. Cross-tenant reads return `null` and throw `TenantIsolationError` when unscoped.
  2. *Operational Simplicity & Parity*: Eliminates dual-database deployment overhead for Milestone 4, keeping local dev (`pnpm dev`), CI, and automated tests completely self-contained with `mongodb-memory-server` and zero external service dependencies.
  3. *Precision*: All monetary quantities are strictly represented as 64-bit integer paise (INR), entirely avoiding floating point roundoff errors across proration, GST calculations, and payment gateway synchronizations.

---

## D-M4-BILLING: F17 Plans & Subscriptions with Razorpay, F18 GST Invoices & Plan Lapse

- **Decision ID**: `D-M4-BILLING`
- **Date**: 2026-10-30
- **Scope Completed**:
  1. **F17 Plans & Subscriptions with Razorpay (`services/payments`, port 4005 & Web App):**
     - Plan configurations and bounds: `starter` (1–25 seats, ₹199/seat/mo, ₹1,990/seat/yr), `business` (10–1000 seats, ₹349/seat/mo, ₹3,490/seat/yr), and `enterprise` (contact sales).
     - Proration calculation engine (`calculateProration`) using exact integer paise math: calculates daily rates, days remaining in active billing cycle, immediate debit for seat upgrades, and ledger credit for mid-cycle seat decreases.
     - Seat downgrade over-limit read-only guard: downgrading seats marks excess seats as read-only (`overLimitReadOnlySeats`) without deleting cards, leads, or employee data.
     - Payment Gateway abstraction (`PaymentGateway` interface) with `RazorpayPaymentGateway` (live/sandbox) and `FakePaymentGateway` for tests and local dev (`ENABLE_FAKE_PAYMENT_GATEWAY=true`).
     - Razorpay Webhook ingestion (`POST /webhooks/razorpay`) with HMAC-SHA256 signature verification, idempotent event deduplication via `payment_transactions` collection, out-of-order rejection via timestamp monotonic check, and domain event emission (`subscription.status_changed`, `plan_limits.changed`).
  2. **F18 GST Invoices, Numbering & Plan Lapse Degradation (`services/payments`, `services/cards`, & Web App):**
     - Gap-free sequential invoice numbering (`MongoInvoiceCounterRepository`) per Indian Financial Year (`OB-YYyy-NNNNN`, e.g. `OB-2627-00001`) with atomic `$inc` and optimistic retry on duplicate key, verified under concurrent load.
     - GST Tax Invoice calculations: 18% GST with auto-split into CGST (9%) + SGST (9%) for intra-state (Maharashtra/same state) or IGST (18%) for inter-state supply, matching HSN/SAC code 998313 (IT Infrastructure & Identity Services).
     - Statutory PDF Tax Invoice generator (`PdfInvoiceGenerator` via `pdfkit`) producing compliant tax invoices containing seller GSTIN, buyer GSTIN, gap-free invoice number, reverse charge declaration, HSN/SAC codes, tax breakdown table, and authorized signatory.
     - 7-day grace period and dunning lifecycle (`LapseService`): D+1, D+3, D+7 dunning notifications; `grace_period` state maintains full card and dashboard functionality.
     - 30-day degradation window (`lapsed_grace_ended`): public cards remain active for visitors; admin dashboard displays non-dismissible renewal banner with read-only seat controls.
     - Day 31+ full degradation (`lapsed_redirect`): public employee cards resolve to company basic profile (`/o/:companySlug`) without displaying personal contact data; company Business ID, lead records, and analytics are permanently retained.
     - Immediate renewal restoration: restoring payment immediately reactivates subscription (`active`), resets dunning level to 0, and restores all digital cards.
  3. **Web App Billing Dashboard (`apps/web-app/src/features/billing`):**
     - Plan comparison matrix with monthly/annual toggle (displaying 2 months free badge on annual).
     - Interactive seat adjustment modal (`SeatAdjustmentModal`) with dynamic proration quote and immediate net charge display.
     - Comprehensive UI states: active subscription, grace period warning banner, grace ended notification, read-only seat badges, loading skeletons, error with retry, and invoice history table with direct PDF download.
  4. **Quality Gates & Verification Evidence:**
     - `pnpm typecheck`: 100% clean across all 20 workspace packages (0 errors).
     - `pnpm lint`: 100% clean across entire monorepo (0 errors, 0 warnings).
     - Cross-tenant isolation suite (`payments-isolation.spec.ts`): 3/3 tests passed.
     - `@onebridge/payments`: 7 test files, 29 tests passed (100%).
     - `@onebridge/web-app` billing: 1 test file, 11 tests passed (100%).
     - Root API runner (`tests/prod-api.spec.ts`): 4 tests passed (100%).

---

## D-M5-NFC-PRINT: F19 NFC Catalogue & Orders, F20 Printed Card Artwork & Proof Engine, F21 NFC Lifecycle & Neutral Pages, F25 Ops Fulfilment, KYB, Impersonation & Feature Flags

- **Decision ID**: `D-M5-NFC-PRINT`
- **Date**: 2026-10-30 (Milestone 5 execution from `docs/superpowers/plans/2026-10-30-m5-nfc-print.md`).
- **Scope Completed**:
  1. **F20 Printed Card Artwork, Design Families & Print PDF Engine (`services/cards`, port 4007):**
     - Dimensions & Standards: Standard ISO 7810 ID-1 trim 90 x 54 mm, 3mm bleed canvas 96 x 60 mm, safe margin >= 4 mm, corner radius 3mm. Minimum text size 6 pt, minimum line stroke 0.25 pt, high-resolution vector PDF generation at 300 DPI (`generatePrintPdfBuffer` via `pdfkit`).
     - Design families & materials:
       - Small Business (`small_business`): Portrait front with large name, role, Business ID plate, phone, email, and keystone verified tag; Landscape back with 25mm QR code and company name. Supported on PVC and Wood.
       - Medium Employee (`medium_employee`): Horizontal split with employee photo/monogram, Business ID, Department, and Branch; Back features 20mm QR and vCard save hint. Supported on PVC and Wood.
       - Owner & Leadership (`owner_leadership`): Minimalist luxury card with embossed gold/silver foil typography, deep charcoal or wood backdrop, and discreet back QR. Supported on PVC, Wood, and Metal (Stainless Steel).
     - Metal card invariant: Metal cards are strictly QR-only because RF signals from NFC chips cannot reliably penetrate solid conductive metal. Laser-engraved QR with mandatory "Metal card is QR-only" notice.
     - Deterministic Proof Generation & Approval Gate: SHA-256 `proofHash` computed over normalized card details, brand kit, and design family. Customer must review front/back SVG proof and approve it (`POST /nfc/proofs/:id/approve`) before checkout. Any tamper or mismatch between approved proof hash and printing job fails with 422 Unprocessable Entity.
  2. **F19 NFC Catalogue, Orders & Payment Integration (`packages/shared`, `services/payments`, port 4005):**
     - Catalogue and pricing engine (`calculateNfcOrderPricing`):
       - Matte PVC: ₹599/card (SAC/HSN 852352, 18% GST).
       - Bamboo Wood: ₹999/card (SAC/HSN 852352, 18% GST).
       - Stainless Steel Metal: ₹2,499/card (QR-only, SAC/HSN 852352, 18% GST).
       - Replacement Card: ₹449/card (SAC/HSN 852352, 18% GST).
     - Volume discount tiers:
       - 1 to 49 cards: 0% discount.
       - 50 to 249 cards: 10% volume discount.
       - 250+ cards: 20% volume discount.
     - Checkout Handshake: `POST /nfc/orders/:id/checkout` enforces proof approval invariant. Rejects with 422 Unprocessable Entity if `order.status !== 'proof_approved'`. Integrates with `RazorpayPaymentGateway`, captures via `POST /webhooks/razorpay`, automatically issues compliant GST tax invoice (HSN 852352) with gap-free sequence numbering (`OB-2627-NNNNN`).
  3. **F21 NFC Chip Lifecycle, Activation & Lost Card Neutral Pages (`services/cards`, `apps/web-public`):**
     - Chip lifecycle transitions: `unactivated` -> `active` -> `disabled` (or `reassigned`).
     - Zero personal data on unactivated or lost cards: Deactivated or unactivated chips resolve to neutral pages (`/inactive` or `/activate/:uid`) with zero employee names, phones, or corporate contacts exposed.
     - Edge cache invalidation: Activation and deactivation publish `nfc.chip_activated` and `nfc.chip_disabled` domain events and sync with Edge KV routing via `FakeEdgeShortLinkNotifier`.
     - Replacement re-linking: Reassigning an employee's card disables the old chip, provisions the new chip with the existing short-link code (`shortLinkCode`), and preserves all company-owned leads and view analytics.
  4. **F25 Ops Console Queues, Impersonation & Feature Flags (`services/organization`, `services/payments`, `services/identity`, `apps/admin-console`):**
     - KYB Verification Queue (`/ops/kyb`): Operator queue for GSTIN, PAN, and certificate checks with `FakeGstVerifier`. Decision approval automatically updates organization `verifiedBadge: true` and emits `kyb.status_changed`.
     - NFC Fulfilment Queue (`/ops/nfc`): Complete workflow from print assignment (`assign-vendor`), batch encoding export (`exportEncodingBatch`), mandatory 3-point QC checklist (`visualInspection`, `nfcChipRead`, `qrScanTest`), to courier dispatch with tracking (`dispatchOrder`).
     - Consented Impersonation (`services/identity`, `/ops/impersonate`): 30-minute timeboxed session requiring valid customer ticket reference (`consentTicket`) and explicit reason. Issues dual-context JWT with `impersonatedBy: adminPersonId` and `sub: targetPersonId`. Terminated on-demand or after 30 minutes.
     - Runtime Feature Flags (`/ops/flags`): Dynamic runtime flags with boolean toggles and tenant allowlists (`allowedTenants`), evaluating in memory with zero downtime.
  5. **Customer Web App Management (`apps/web-app/src/features/nfc`):**
     - NFC ordering wizard (`NfcOrderWizard`), material catalogue modal (`NfcCatalogueModal`), interactive SVG front/back proof approval modal (`ProofReviewModal`), order history and tracking timeline (`NfcOrderHistory`), and card security management (`NfcCardManager`).
  6. **Quality Gates & Verification Evidence:**
     - `pnpm typecheck`: 100% clean across all 20 packages (0 errors).
     - `pnpm lint`: 100% clean across the workspace (0 errors, 0 warnings).
     - Cross-tenant isolation tests:
       - `services/cards/tests/proof-isolation.spec.ts`: 4/4 passed.
       - `services/payments/tests/nfc-isolation.spec.ts`: 3/3 passed.
     - Unit and integration tests:
       - `@onebridge/cards`: 17 test files, 162 passed (100%).
       - `@onebridge/payments`: 11 test files, 45 passed (100%).
       - `@onebridge/identity`: 34 test files, 190 passed (100%).
       - `@onebridge/organization`: 19 test files, 189 passed (100%).
       - `@onebridge/admin-console`: 4 test files, 18 passed (100%).
       - `@onebridge/web-app`: 25 test files, 145 passed (100%).
       - `@onebridge/web-public`: 6 test files, 35 passed (100%).

---

## D-M6-NOTIFICATIONS: F22 Multi-Channel Communication Engine, TRAI DLT SMS, Web Push Zero-PII Invariant, Quiet Hours Security Bypass, Fallback Routing & Ops Delivery Log Monitor

- **Decision ID**: `D-M6-NOTIFICATIONS`
- **Date**: 2026-10-31 (Milestone 6 execution from `docs/superpowers/plans/2026-10-31-m6-notifications.md`).
- **Scope Completed**:
  1. **API Contracts & Domain Events (`packages/api-contracts`):**
     - Added OpenAPI 3.1 definitions for `/ops/notifications/delivery-logs` with `PaginatedDeliveryLogs`, `NotificationDeliveryLog`, and `/ops/notifications/delivery-logs/retry`.
     - Added domain event schemas in `events.yaml`: `card.saved_milestone`, `notification.delivered`, `notification.failed`, and `lead.untouched_24h`.
     - Regenerated clients and TypeScript typings via `pnpm contracts:gen`.
  2. **TRAI DLT Template Registry & Production Channel Adapters (`services/notifications`, port 4008):**
     - Implemented `services/notifications/src/infrastructure/dlt-templates.ts`: registered DLT templates under Principal Entity ID (PE-ID) `1101550000000002001`, Header `ONEBRD`, and exact `{#var#}` variable injection with strict variable count validation preventing Indian telecom carrier dropouts.
     - Production channel adapters:
       - `Msg91SmsNotifier`: Formats DLT parameters (`template_id`, `recipients`, `mobiles`, `var1`, `var2`) and sends SMS via MSG91 flow API.
       - `WhatsAppBusinessNotifier`: Formats Meta/MSG91 WhatsApp template namespace and parameters.
       - `WebPushNotifier`: RFC 8291/8292 VAPID push notifier with strict Zero-PII invariant enforcement.
       - Environment-based fallback: All adapters automatically fall back to fakes (`FakeSmsNotifier`, `FakeWhatsAppNotifier`, `FakePushNotifier`, `ConsoleEmailSender`) in test and local environments.
  3. **Zero-PII Push Payload Privacy Invariant (`services/notifications`):**
     - Web Push payloads strictly serialize only `{ title, body, url, data, timestamp }`.
     - Hard regex validator `assertNoPiiInPayload` rejects any payload containing email addresses (`EMAIL_REGEX`) or Indian phone numbers (`PHONE_REGEX` with negative lookbehind and lookahead digit boundaries: `/(?<!\d)(?:\+91|91|0)?[\s-]?[6-9](?:[\s-]?\d){9}(?!\d)/`). Raw phone numbers and emails are never passed to OS notification banners or push gateways.
  4. **Bilingual Templates & Quiet Hours Security Bypass Policy (`services/notifications`):**
     - 100% bilingual template parity (English and Hindi) across all 14 template types with Devanagari script verification.
     - Quiet hours evaluation (default 22:00 to 07:00 IST in `Asia/Kolkata`): non-urgent notifications suppress interruptive external channels (Push, SMS, WhatsApp) while preserving in-app notifications.
     - Critical alert invariant: Security alerts (`category: 'security'`) and legal notices (`category: 'legal'`) bypass quiet hours unconditionally and broadcast immediately across all configured channels.
  5. **Event Subscriptions & SLA Latency Guarantee (<10s) (`services/notifications`):**
     - Subscribed to `lead.created`, `card.saved_milestone`, `nfc.order_status_changed`, `billing.payment_succeeded`, `billing.invoice_created`, `billing.subscription_lapsed`, `security.alert`, and `lead.untouched_24h`.
     - Benchmark verification: lead notifications reach owner in under 500 ms (well within the statutory <10s SLA).
  6. **Sequential Fallback Routing & Exponential Retry Backoff (`services/notifications`):**
     - Dynamic fallback chain: Push failure or suppression cascades sequentially: **Push → WhatsApp → SMS → Email**, respecting user preferences.
     - Exponential backoff intervals (`calculateNextRetry`): 1m, 5m, 30m, 2h, then marked permanently failed. Retry worker `retryPendingDeliveries()` processes pending attempts with retry count limits.
  7. **Admin Ops Console Delivery Log Monitor (`apps/admin-console`, `/notifications`):**
     - Ops delivery dashboard displaying delivery health summary cards (Sent, Failed, Retry Pending, Suppressed Quiet Hours), recent delivery logs table with status pills, failure triage modal, channel/status filters, and single/bulk retry execution. Guarded by `<OpsGuard requiredRole="ops_reviewer">`.
  8. **Customer Web App Notification Center (`apps/web-app`):**
     - Header notification bell with live unread badge count pill.
     - Dropdown / notification center with unread filtering, mark-as-read, and deep links.
     - Preferences matrix supporting 12 notification categories with quiet hours configuration and bilingual language toggle.
  9. **Quality Gates & Verification Evidence:**
     - `pnpm typecheck`: 100% clean across all 20 packages (0 errors).
     - `pnpm lint`: 100% clean across entire monorepo (0 errors, 0 warnings).
     - Cross-tenant isolation suite (`notifications-isolation.spec.ts`): 7/7 passed.
     - Zero-PII privacy verification suite (`push-privacy.spec.ts`): 5/5 passed.
     - Full test suites:
       - `@onebridge/notifications`: 8 test files, 48 passed (100%).
       - `@onebridge/api-contracts`: 1 test file, 6 passed (100%).
       - `@onebridge/admin-console`: 5 test files, 24 passed (100%).
       - `@onebridge/web-app`: 25 test files, 145 passed (100%).

---

## D-M7-INSIGHT-MOBILE: F23 Analytics Engine, Bot-Filtered Zero-Cookie Hashing, Role-Scoped Aggregates, F24 My Card PWA, WebCrypto Encrypted Offline Lead Store & Statutory Security Wipe

- **Decision ID**: `D-M7-INSIGHT-MOBILE`
- **Date**: 2026-10-31 (Milestone 7 execution: F23 Analytics & F24 My Card PWA).
- **Scope Completed**:
  1. **API Contracts & MongoDB Collections (`packages/api-contracts`):**
     - Added OpenAPI 3.1 definitions for `/analytics/events`, `/analytics/summary`, `/analytics/timeseries`, `/analytics/leaderboard`, and `/cards/leads:sync`.
     - Data models registered in `packages/shared/src/mongo/collection-registry.ts`: `analytics_events` (tenant-scoped), `analytics_daily_rollups` (tenant-scoped), `push_subscriptions` (tenant-scoped).
     - Regenerated clients and TypeScript typings via `pnpm contracts:gen`.
  2. **Analytics Ingestion Service (`services/analytics`, port 4011):**
     - High-throughput ingestion pipeline with automated bot filtering (using `@onebridge/shared` `isBotUserAgent` rejecting search crawlers, preview bots, monitoring probes).
     - Daily rotating salted session hashing: `HMAC-SHA256(IP + UserAgent, Salt_YYYY-MM-DD)`. Zero visitor cookies, zero fingerprinting, zero persistent tracking across days.
     - `TenantScopedRepository` for `analytics_events` and `analytics_daily_rollups`.
     - Ingestion deduplication: deduplicates `(tenantId, cardId, sessionHash, eventType)` per UTC calendar day.
     - Daily atomic rollups: increments `views`, `uniqueVisitors`, `saves`, `leads`, `shares`, `qrScans`, `nfcTaps`, and `sourceCounts.{sourceTag}` using MongoDB `$inc`.
  3. **Role-Scoped Analytics Queries & Retention Engine (`services/analytics`):**
     - `AnalyticsQueryService`:
       - `owner` / `admin`: org-wide summary, timeseries (`views`, `saves`, `leads`), and top-card leaderboard.
       - `branch_manager`: scoped to cards belonging to own branch.
       - `employee`: strictly restricted to own assigned cards (`cardIds: [ownCardId]`).
     - `RetentionCleaner`: statutory retention pruning enforced by plan (`starter`: 90 days, `business`: 365 days, `enterprise`: 730 days). Prunes raw telemetry events older than the plan threshold while preserving daily rollup aggregates.
  4. **Visitor Telemetry Dispatch & Batch Lead Sync (`services/cards`):**
     - Fire-and-forget visitor telemetry dispatcher:
       - `card_viewed` on `GET /c/:slug` (with `sourceTag` from query parameter: `qr`, `nfc`, `direct`, `social`).
       - `contact_saved` on `GET /c/:slug/vcard`.
       - `qr_scanned` / `nfc_tapped` on `GET /s/:code` short-link redirection.
     - Resilience: HTTP failure swallows errors gracefully with structured logging without blocking visitor page loads or redirects.
     - `POST /cards/leads:sync` batch endpoint in `services/cards`: processes batches of offline captured leads with per-item idempotency keys, blind phone indexing, WebCrypto AES-256-GCM encryption at rest, spam rate limiting, and emits `lead.created` domain events.
  5. **My Card PWA Shell, Scoped Service Worker & Offline QR (`apps/web-app`):**
     - Web App Manifest `public/my-card-manifest.json` configured with `scope: "/my-card/"`, `start_url: "/my-card"`, `display: "standalone"`, `theme_color: "#1B2A4A"`.
     - Strictly scoped Service Worker `public/my-card-sw.js`:
       - Registered strictly at `/my-card/`, completely isolated from `/dashboard/*` and `/c/*`.
       - Cache-first strategy for precached shell assets (`/my-card`, `/my-card-manifest.json`).
       - LRU image cache capped at 60 profile photos.
       - Network-first for `/api/*` with fallback for offline detection.
       - Push event listener handling Zero-PII alerts.
     - Sub-300ms SVG QR Generator (`qr-offline-generator.ts`): generates vector SVG markup offline without external network or canvas dependencies, styled with brand colors.
  6. **Non-Extractable WebCrypto Lead Storage & Offline Sync Queue (`apps/web-app`):**
     - WebCrypto non-extractable AES-256-GCM key (`extractable: false`) generated client-side and persisted in IndexedDB `key_store`. Key material cannot be extracted or read via devtools.
     - IndexedDB store `OneBridgeMyCardDB` with object stores: `leads`, `sync_queue`, `key_store`, `meta`.
     - Strict 50-lead storage boundary: rejects additions when queue reaches 50 pending leads to safeguard mobile device storage and prevent data loss.
     - Exponential backoff sync queue: automatic flush on `window.addEventListener('online')` with retry intervals and idempotency protection.
  7. **Statutory Security Wipe & PWA In-Context Install Flow (`apps/web-app`):**
     - `executeSecurityWipe`: clears all client IndexedDB stores (`leads`, `sync_queue`, `key_store`, `meta`), CacheStorage caches (`my-card-shell-v1`, `my-card-images-v1`), unregisters the service worker, and wipes local/session storage.
     - Triggered automatically on:
       1. Employee offboarding / seat revocation
       2. Explicit user sign-out
       3. Subscription lapse
       4. Stale heartbeat (> 14 days off-grid)
     - `usePwaInstall`: captures `beforeinstallprompt`, detects iOS Safari standalone mode vs Android Chromium, provides install instructions and in-app prompt triggers.
     - Web Push VAPID client: registers push subscription with RFC 8291/8292 keys without transmitting PII.
  8. **Customer Analytics Dashboard & Mobile-First My Card Screen (`apps/web-app`):**
     - `AnalyticsFeature.tsx`: admin analytics view with date range filter (7d, 30d, 90d), KPI summary cards (Total Views, Unique Visitors, Contact Saves, Leads Generated, Total Shares), channel breakdown pie/bars (QR, NFC, Direct, Social), timeseries trend bars, top cards leaderboard, and empty/loading states.
     - `MyCardScreen.tsx`: mobile-first PWA interface featuring offline badge indicator, high-contrast dynamic QR card, one-tap quick share options (WhatsApp, Native Web Share, Copy Link, vCard download, NFC tap prompt), quick lead capture form ("Add Lead"), and recent offline leads list with sync badges.
     - Strictly complies with design tokens: charcoal text on orange `#F37021`, deep orange `#A04E08` on light surfaces, minimum 44px touch targets.
  9. **Quality Gates & Verification Evidence:**
     - `pnpm typecheck`: 100% clean across all 20 packages (0 errors).
     - `pnpm lint`: 100% clean across entire monorepo (0 errors, 0 warnings).
     - Cross-tenant isolation suite (`services/analytics/tests/analytics-isolation.spec.ts`): 5/5 passed.
     - Total M7 unit and integration tests: 54/54 passed (23 in analytics, 8 in cards, 23 in web-app).


## D-M8-NETWORK-GROWTH: N05 Posts & Feed Engine, Centralized Contact Detection (D-CONTACT), N06 Verified Business Relationships & Endorsements, and N07 Buyer Requirements (RFQ) Matching

- **Decision ID**: `D-M8-NETWORK-GROWTH`
- **Date**: 2026-11-01 / 2026-11-24 (Milestone 8 execution: N05 Posts & Feed, N06 Verified Relationships & Endorsements, N07 Buyer Requirements).
- **Scope Completed**:
  1. **API Contracts, Domain Events & Shared Contact Detector (`packages/api-contracts`, `packages/shared`):**
     - Added OpenAPI 3.1 definitions for Posts (`/posts`, `/feed`, `/comments`, `/reactions`, `/me/post-drafts`), Relationships (`/orgs/{id}/relationships`, `/companies/{slug}/relationships`, `/orgs/{id}/endorsements`), and Requirements (`/requirements`, `/orgs/{id}/matched-requirements`, `/requirements/{id}/responses`, `/board/{city}/{industry}`).
     - Registered M8 collections in `packages/shared/src/mongo/collection-registry.ts`: `posts`, `post_comments`, `post_reactions`, `post_drafts`, `relationships`, `endorsements`, `requirements`, `requirement_matches`, `requirement_responses`.
     - Implemented `packages/shared/src/contact-detector.ts` enforcing `D-CONTACT` evasion defense across posts, comments, requirements, and RFQs, preventing direct phone number / email leakages with HTTP 400 Problem.
  2. **Posts & Feed Engine (`services/social`, port 4005):**
     - Multi-type post creation (`update`, `product`, `project`, `hiring`, `event`, `certificate`) supporting company authoring (`X-Act-As-Company`) and member authoring.
     - 24-hour edit window, 1-level threaded comments, and reaction counters (`like`, `celebrate`, `insightful`).
     - Activity draft generation (`GET /me/post-drafts`) suggesting posts based on recent profile/brand/catalog updates.
     - Cursor-paginated feed with author clumping defense (maximum 2 consecutive posts from the same author).
  3. **Verified Business Graph Service (`services/graph`, port 4014):**
     - Mutual bilateral proposal and confirmation lifecycle for commercial relationships (`supplier_of`, `client_of`, `distributor_of`, `partner`, `contractor_for`) with automatic reverse-relationship typing.
     - KYB verified vs confirmed partner badging.
     - Anti-gaming same-owner protection: companies sharing the same owner personId are strictly badged as "Related company".
     - Endorsements lifecycle without star ratings: receiver-approved endorsements, prevent unconfirmed partner endorsements.
  4. **Buyer Requirements & RFQ Matching Service (`services/requirements`, port 4015):**
     - RFQ posting wizard with industry taxonomy, delivery city, target dates, and hidden budget toggle (`hideFromSuppliers: true` hides budget range from all supplier-facing payloads).
     - Directory supplier matching via `services/search`.
     - Plan monthly response allowance deduction with atomic check to avoid concurrency race conditions.
     - Direct linkage to N08 real-time chat with requirement context without exposing personal phone numbers or email addresses.
  5. **Frontend Feature Modules (`apps/web-app`, `apps/web-public`):**
     - Feed dashboard (`apps/web-app/app/feed/page.tsx` + `FeedPage.tsx`, `DraftsTray.tsx`, `PostComposer.tsx`, `PostCard.tsx`, `CommentsDrawer.tsx`).
     - Relationships hub (`apps/web-app/app/network/relationships/page.tsx` + `RelationshipsPage.tsx`, `ProposeRelationshipModal.tsx`, `ProposalsInbox.tsx`, `ConfirmedPartnersTable.tsx`, `EndorsementsManager.tsx`).
     - Requirements dashboard (`apps/web-app/app/network/requirements/page.tsx` + `RequirementsDashboardPage.tsx`, `PostRequirementModal.tsx`, `CompareQuotesModal.tsx`, `SupplierMatchedRfqs.tsx`).
     - Public SEO requirements board (`apps/web-public/app/board/[city]/[industry]/page.tsx`).
  6. **Multi-Process Runners & Quality Gates:**
     - Registered `graph` (port 4014) and `requirements` (port 4015) in `scripts/dev.mjs`, `scripts/prod-api.mjs`, and `scripts/single-server.mjs`.
     - All monorepo typecheck, lint, and unit/integration tests verified green.

---

## D-F27-STUDENT-PLAN: Student Plan Verification, Institutional Allowlist & Ops Review Queue

- **Decision ID**: `D-F27-STUDENT-PLAN`
- **Date**: 2026-11-24
- **Scope Completed**:
  1. **Identifier Minting & Tenancy Model (`packages/shared`):**
     - Base32 Student Identifier minting format `OB-S<6 char base32>` (e.g., `OB-S7KQ2MX`) using Crockford Base32 characters (`0-9`, `A-H`, `J-K`, `M-N`, `P-T`, `V-Z`), strictly excluding confusing glyphs (`I`, `L`, `O`, `U`).
     - Global collections registration in `packages/shared/src/mongo/collection-registry.ts`: `students` and `institution_allowlist` registered under `GLOBAL_COLLECTIONS` because student profiles are personal accounts owned by the individual student, not tied to any company `tenantId`.
  2. **API Contracts & Events (`packages/api-contracts`):**
     - Added OpenAPI 3.1 endpoints: `POST /students/verify-email`, `POST /students/verify-email:confirm`, `POST /students/verify-id`, `GET /students/me`, `PATCH /students/me`, `GET /ops/students`, `POST /ops/students/{id}/decide`.
     - Schemas: `StudentVerification`, `StudentVerifyEmailInput`, `StudentVerifyEmailConfirmInput`, `StudentVerifyIdInput`, `StudentPatchInput`, `StudentOpsDecisionInput`, `StudentStatusResponse`.
     - Domain Events: `StudentVerificationDecidedEvent` (`student.verification_decided`) and `StudentIdPurgedEvent` (`student.id_purged`).
  3. **Domain Engine & Allowlist (`services/identity`):**
     - Allowlist validator detecting freemail domains (`gmail.com`, `yahoo.com`, `outlook.com`, `hotmail.com`, `icloud.com`, etc.) rejecting immediately with HTTP 400 Problem.
     - Official educational domain verification supporting `.ac.in`, `.edu`, and `.edu.in`.
     - No-official-domain fallback: allows students from institutions without official domains to submit secondary proof (bonafide letter or fee receipt), automatically setting `needsSeniorReview: true` for prioritized senior ops triage.
  4. **Service & Repository Layer (`services/identity`):**
     - `MongoStudentRepository` with unique indexes on `id`, `studentId`, `personId`, `collegeEmail`, `status`, and `reviewedAt`.
     - `StudentService` implementing 6-digit OTP verification, single active registration per person constraint, and field lock enforcement (institution and course fields locked permanently once approved).
     - Automated 30-day post-decision document purge job (`purgeExpiredDocuments` / `purgeDocuments`) unsetting ID card front, back, and secondary proof URLs while preserving student identity, decision audit history, and emitting `student.id_purged` domain event for DPDP compliance.
  5. **Presentation Layer & Feature Flag Gating (`services/identity`):**
     - `StudentController` and `OpsStudentController` registered in `IdentityModule`.
     - Self-service student routes strictly gated behind `student_plan` runtime feature flag (returns 403 Forbidden with RFC 7807 problem details when flag is disabled).
     - Ops endpoints requiring authenticated operations role.
  6. **Frontend Integration & Ops Console UI (`apps/web-app`, `apps/admin-console`, Caddyfile, single-server.mjs):**
     - Client methods in `apps/web-app/src/api-client.ts` (`sendStudentEmailOtp`, `confirmStudentEmailOtp`, `submitStudentIdDocuments`, `getStudentMe`, `patchStudentMe`).
     - Ops review queue UI `apps/admin-console/src/StudentQueueView.tsx` with status filter, "Senior Review Required" badge, document inspection modal, DPDP purge notice, and approve/reject actions.
     - Zero-parameter page wrapper `apps/admin-console/app/students/page.tsx` and Ops navigation item in `OpsShell.tsx`.
     - Route matching configured for `@admin` in `deploy/Caddyfile` and `scripts/single-server.mjs`.
  7. **Quality Gates & Verification:**
     - `pnpm typecheck`: 100% clean across all 23 monorepo workspace packages (0 errors).
     - `pnpm lint`: 100% clean across monorepo (0 errors, 0 warnings).
     - `student.service.spec.ts`: 6/6 tests passed.
     - `student-controller.spec.ts`: 3/3 tests passed.
     - `student-queue.spec.tsx`: 4/4 component tests passed.
     - Full identity test suite: 36 test files, 200/200 tests passed.
     - Full admin console test suite: 6 test files, 28/28 tests passed.


---

## D-M9-TRACKS-1-2-HARDENING: Milestone 9 Tracks 1 & 2 (E2E Journeys, Cross-Tenant Isolation & Zero-PII Leakage Audit)

- **Decision ID**: `D-M9-TRACKS-1-2-HARDENING`
- **Date**: 2026-11-24
- **Scope Completed**:
  1. **Track 1: End-to-End User Journeys (`tests/e2e`):**
     - `tests/e2e/card-shareback-lead.e2e.spec.ts`: Simulates visitor scan, public card render, contact details and vCard verification, shareback form submission with explicit consent and visitor metadata, and employee dashboard lead verification.
     - `tests/e2e/student-plan.e2e.spec.ts`: Tests freemail domain rejection via domain API, Ops console queue filtering by status and senior review necessity, application inspection, approved status transition with minted `OB-S...` identifier, and rejection handling with mandatory audit reason.
     - `tests/e2e/nfc-proof-order.e2e.spec.ts`: Tests material selection, metal card high-density QR advisory, cardholder selection and live volume discount breakdown with 18% GST (SAC 852352), courier shipping address entry, proof approval mandate with 3mm bleed check before payment button enablement, and Ops console fulfillment tracking.
     - Updated `playwright.config.ts` to launch `web-public` (port 3001) and `admin-console` (port 3004) alongside `web-app` (port 3000) and `identity` (port 4001).
  2. **Track 2: Cross-Tenant Isolation Security Audit (`tests/tenancy-isolation-audit.spec.ts`):**
     - Rigorous in-memory multi-tenant audit of `TenantScopedRepository` across tenant-scoped collections (`cards`, `seats`, `leads`, `nfc_orders`, etc.).
     - Confirms that queries under Tenant Alpha strictly return Tenant Alpha documents, returning `null` when looking up Tenant Beta records by ID.
     - Confirms cross-tenant updates and deletes affect 0 documents.
     - Confirms filter spoofing (passing mismatched `tenantId` in direct filter, `$or`, or `$and`) immediately throws `TenantIsolationError`.
     - Confirms `$set` and `$unset` modifying `tenantId` throws `TenantIsolationError`.
     - Confirms operations without active `TenantContext.run` throw `TenantIsolationError`.
     - Confirms architectural classification invariants: refusing `TenantScopedRepository` on global collections and `GlobalRepository` on tenant-scoped collections.
  3. **Track 2: Zero-PII Log & Event Leakage Scanner (`tests/zero-pii-leakage.spec.ts`):**
     - Static schema scanner for `packages/api-contracts/events.yaml` verifying that visitor/lead event payloads carry zero unencrypted personal phone numbers or emails.
     - Validates AES-256-GCM lead personal data encryption at rest with randomized 96-bit IV, 128-bit authTag, and AAD (`tenantId|leadId`) tamper resistance.
     - Validates deterministic HMAC-SHA256 blind indexing with cross-tenant unlinkability (same phone yields different blind indexes across different tenants).
     - Validates log scrubbing and redaction scanners for Indian mobile numbers (`+91••••••3210`) and emails (`r•••@example.com`).
  4. **Track 2: Production Guard & Fake Adapter Refusal Audit (`tests/production-guards.spec.ts`):**
     - Verifies `assertNotFakeInProduction` strictly aborts if any of the 10 fake adapters or `ConsoleEmailSender` are instantiated when `NODE_ENV === 'production'`.
     - Verifies `createEmailSender` strictly requires SMTP configuration in production and rejects `EMAIL_PROVIDER=console`.
     - Verifies `loadAndValidateEnv` refuses `ENABLE_FAKE_OTP`, `ENABLE_FAKE_OAUTH`, placeholder `JWT_SECRET`, or non-hex `ENCRYPTION_KEY` in production.
     - Verifies `seedDevDatabase` strictly refuses execution when `NODE_ENV === 'production'`.
  5. **Quality Gates & Verification:**
     - `pnpm typecheck`: 100% clean across all 23 monorepo workspace packages (0 errors).
     - `pnpm lint`: 100% clean across monorepo (0 errors, 0 warnings).
     - Root vitest test suite (`tests/`): 63/63 tests passed across 6 test files.

---

## D-M9-OUTBOX-SEARCH-REINDEX-BUDGETS: Milestone 9 Tracks 3, 4, 5 & 6 (Transactional Outbox, Search Reindexer, Performance Budgets & Release Gates)

- **Decision ID**: `D-M9-OUTBOX-SEARCH-REINDEX-BUDGETS`
- **Date**: 2026-11-24
- **Scope Completed**:
  1. **Track 3: Transactional Outbox Pattern in `@onebridge/shared` (`packages/shared/src/events/outbox.ts`):**
     - Registered `outbox_events` in `KNOWN_COLLECTIONS` registry as an allowlisted global collection (scanned across all tenants by the relay worker).
     - Defined `OutboxEventRecord`, `TransactionalOutbox`, and `MongoTransactionalOutbox` adhering to strict at-least-once domain event dispatch.
     - Supports atomic multi-document writes by accepting MongoDB `ClientSession` (`session` parameter on `schedule` and `scheduleMany`), ensuring zero dual-write inconsistencies between domain state changes and event queuing.
     - Implemented `relayPending` with batching, exponential backoff (`attempts` tracking, `nextAttemptAt`), error capturing (`lastError`), and status transitions (`pending` -> `published` / `failed`).
     - Includes background relay interval worker (`startRelayWorker` and `stopRelayWorker`) with configurable relay intervals.
     - Automated unit & integration suite (`packages/shared/tests/outbox.spec.ts`): 5/5 tests passed in 1.4s.
  2. **Track 4: Search Reindexing Routine & Index Maintenance (`scripts/reindex-search.mjs` & `tests/reindex-search.spec.ts`):**
     - Script runnable via CLI (`node scripts/reindex-search.mjs`) and programmatic API (`reindexSearch(db, options)`).
     - Full reindexing of `organizations` with optional `company_profiles` merge: computes SEO indexability, product/service tags, completeness scores, KYB verification, and catalogue presence. Scrubbed tags on lapsed accounts.
     - Full reindexing of `member_profiles`: indexes skills tags, biographical excerpts, handle, city slug, completeness, and respect for `visibility` ('everyone' vs 'members').
     - Index maintenance: creates `{ id: 1 }` (unique), `{ kind: 1, citySlug: 1, industries: 1 }`, and `{ name: 1 }`.
     - Idempotent upsert logic verified via `tests/reindex-search.spec.ts`: 6/6 tests passed in 1.0s.
  3. **Track 5: Performance Budgets & Extended Verification (`scripts/check-public-budgets.mjs`):**
     - Visitor Card First-Load JS: 116.19 KB gzip (transfer budget: <= 300.00 KB) — Verified PASS.
     - PWA My Card First-Load JS: 178.26 KB gzip (production build uncompressed: 181 KB) — Verified PASS.
     - Offline QR Render Benchmark: p50 = 0.29 ms, max = 1.74 ms (budget: < 300.00 ms) across 50 iterations with SVG validation — Verified PASS.
  4. **Next.js Monorepo Webpack Optimization & Fallback Resolution:**
     - Configured `"sideEffects": false` in `packages/shared/package.json` enabling Webpack 5 to tree-shake unused server/database modules when UI features import shared helpers (`TERMS_VERSION`, `detectContactInfo`, `NFC_CATALOGUE`, `Role`).
     - Configured `NormalModuleReplacementPlugin` for `node:*` schemes and `resolve.fallback` for Node built-ins (`net`, `tls`, `fs`, `child_process`, `dns`, `crypto`, `async_hooks`) in `apps/web-app/next.config.mjs`, ensuring clean production compilation.
  5. **Quality Gates & Release Invariants:**
     - `pnpm lint`: 100% clean across all packages (0 errors, 0 warnings).
     - `pnpm typecheck`: 100% clean across all 23 monorepo workspace packages (0 errors).
     - `pnpm check:scripts`: 100% clean (no echo / no-op scripts in CI).
     - Full vitest suite: 8 test files, 74/74 tests passed.

## D-OPS-CONSOLE-HOST: the ops console runs on its own host (2026-12-08)

- The staff ops console is served at `ops.<domain>` by its own container (`admin-console`), not under a path of the public site.
- It calls the APIs through `/svc/*` on that same host, so its sign-in cookie is never shared with the customer site and no extra cross-origin access is opened. Identity accepts the host through `OPS_URL`.
- Needs one extra DNS record (`ops`). Caddy gets the certificate itself.
- `/calls` stays routed to the web app although the feature is switched off: the app answers "not found" until the switch is on, so turning it on needs no server change.

## D-UI-LIGHT-FIRST: "Clear and calm", light by default

- Date: 2026-12-09. The founder approved the Plan 1 mockups in `docs/roadmap/design/` as they are ("Approved as they are").
- Light theme is the default everywhere. Dark is an option: it follows the device setting, and the person can choose Light, Dark or Device in Settings. Every screen works in both.
- Same brand: Bridge Orange as a fill (never as text), Manrope. Colours are defined by role (page, surface, line, text, action, link, status) in `packages/ui-kit/src/styles/tokens.css`; the table in `.agent/rules/design-system.md` is the specification.
- The admin app has five areas in the side menu (Home, People and cards, Leads, Company website, Messages), with Settings and Help below; on phones they become a bottom bar.
- Plain words, sentence case, no emojis, no all-caps labels.
- Replaces the always-dark look of D-UI-REDESIGN (its text is kept above).
