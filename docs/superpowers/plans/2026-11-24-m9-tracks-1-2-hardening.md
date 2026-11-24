# Milestone 9: Tracks 1 & 2 (E2E Journeys, Tenancy Isolation & Zero-PII Audit) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden OneBridge Grid for production release by creating comprehensive Playwright E2E suites for core user flows (card scan to lead generation, student onboarding to ops approval, NFC proof order) and building automated security verification suites for cross-tenant isolation, zero-PII event/log leakage, and production adapter safety guards.

**Architecture:** Playwright tests simulate full multi-actor browser interactions across `web-public`, `web-app`, and `admin-console`. In-memory and real MongoDB test fixtures verify strict repository tenancy boundaries (`TenantScopedRepository`), ensure zero PII leakage in domain events and logs, and validate that fake external adapters are rejected in production.

**Tech Stack:** TypeScript, Playwright, Vitest, Node.js, Express/NestJS, MongoDB, WebCrypto, `@onebridge/shared`, `@onebridge/api-contracts`.

**Spec:** [AGENTS.md](file:///d:/Onebridge%20projects/Onebridge%20grid/.agent/AGENTS.md) Sections 3 & 8, [docs/plans/features-implementation-handoff.md](file:///d:/Onebridge%20projects/Onebridge%20grid/docs/plans/features-implementation-handoff.md) Section 10.

## Global Constraints

- Every database document and query carries `tenantId`, enforced in the repository layer, never only in controllers.
- Authorisation is checked server-side by tenant and role scope.
- Zero personal data (phone, email, message body) in domain events, logs, push payloads, or analytics names.
- Orange (`#F37021`) is strictly a fill colour, never a text colour. Text on orange must be charcoal (`#1B2A4A`). Deep orange (`#A04E08`) on light surfaces.
- Touch targets must be $\ge 44\text{px}$.
- Respect `prefers-reduced-motion` (150ms gentle fades).
- Production guards (`assertNotFakeInProduction`) must refuse fake adapters when `NODE_ENV === 'production'`.

## Review Focus

1. **Card to Lead Pipeline:** Visitor fills share-back without login; lead is created in employee dashboard with AES-256-GCM encryption at rest for phone/email.
2. **Student Plan Lifecycle:** Institutional domain validation prevents freemails, fallback secondary proof triggers senior review, ops approves, and `OB-S...` identifier is minted.
3. **Cross-Tenant Breach Attempt:** Tenant A deliberately queries tenant B's seats, cards, leads, orders, or relationships; repository throws `TenantIsolationError` or returns empty set.
4. **PII Leakage in Events & Logs:** Event payloads or log statements containing unmasked phone numbers or emails are caught by automated regex scanners.
5. **Production Fake Adapter Leakage:** Starting with `NODE_ENV=production` while any fake adapter (OTP, payment, email) is wired must immediately abort execution.

---

### Task 1: End-to-End User Journeys (Playwright E2E Suite)

**Files:**
- Create: `tests/e2e/card-shareback-lead.e2e.spec.ts`
- Create: `tests/e2e/student-plan.e2e.spec.ts`
- Create: `tests/e2e/nfc-proof-order.e2e.spec.ts`
- Modify: `playwright.config.ts`

- [ ] **Step 1: Create `card-shareback-lead.e2e.spec.ts`**
  - Visitor opens public digital card page (`/c/rohan-verma`).
  - Verifies contact details, vCard download button, and share-back form.
  - Submits visitor contact details (name, phone, optional email, notes, consent checkbox).
  - Asserts success confirmation banner and button design tokens.
  - Employee signs in via `/login` and verifies new lead appears under dashboard/leads list.

- [ ] **Step 2: Create `student-plan.e2e.spec.ts`**
  - Navigates to student onboarding flow (`/student`).
  - Verifies freemail domains (`@gmail.com`) are rejected with clear explanation.
  - Submits valid college email (`@iitb.ac.in`) and receives OTP confirmation.
  - Submits ID document URLs with DPDP consent.
  - Ops reviewer logs in to `/students`, inspects pending application, and approves it.
  - Verifies minted `OB-S...` Student ID.

- [ ] **Step 3: Create `nfc-proof-order.e2e.spec.ts`**
  - Company admin logs in and opens NFC ordering wizard.
  - Selects Matte PVC card material.
  - Inspects artwork proof with 3mm bleed margin.
  - Approves print proof and proceeds to checkout.
  - Verifies order appears in Ops console NFC fulfilment queue (`/nfc`).

- [ ] **Step 4: Verify E2E suite configuration**
  - Ensure `playwright.config.ts` includes the new specs and web server launcher targets.

---

### Task 2: Cross-Tenant Isolation Audit Suite

**Files:**
- Create: `tests/tenancy-isolation-audit.spec.ts`
- Modify: `packages/shared/tests/collection-classification.spec.ts`

- [ ] **Step 1: Write `tests/tenancy-isolation-audit.spec.ts`**
  - Connects to in-memory MongoDB.
  - Tests `TenantScopedRepository` across tenant-scoped collections (`cards`, `seats`, `leads`, `orders`, `posts`, `relationships`, `requirements`).
  - Seeds documents for `tenant-alpha` and `tenant-beta`.
  - Verifies that queries for `tenant-alpha` never return `tenant-beta` documents.
  - Verifies that cross-tenant update or delete operations are rejected.
  - Verifies that omitting `tenantId` throws a runtime `TenantIsolationError`.

- [ ] **Step 2: Run tenancy isolation tests**
  - Run `npx vitest run tests/tenancy-isolation-audit.spec.ts`.

---

### Task 3: Zero-PII Log & Event Leakage Scanner

**Files:**
- Create: `tests/zero-pii-leakage.spec.ts`
- Modify: `packages/shared/src/events/` (if any event builder needs masking)

- [ ] **Step 1: Write `tests/zero-pii-leakage.spec.ts`**
  - Scans all domain event schemas in `packages/api-contracts/events.yaml`.
  - Validates that no event payload schema declares unencrypted/unmasked phone or email properties (`phone`, `email` without blind index or mask).
  - Intercepts `EventBus.publish` and scans payloads emitted across all service test suites for E.164 phone numbers (`+91[0-9]{10}`) and email patterns.
  - Verifies visitor phone and email encryption helper (`encryptVisitorData` / `decryptVisitorData`) with AES-256-GCM.

- [ ] **Step 2: Run zero-PII leakage tests**
  - Run `npx vitest run tests/zero-pii-leakage.spec.ts`.

---

### Task 4: Production Adapter Refusal & Environment Verification

**Files:**
- Create: `tests/production-guards.spec.ts`

- [ ] **Step 1: Write `tests/production-guards.spec.ts`**
  - Tests `assertNotFakeInProduction` for:
    - `FakeOtpSender`
    - `FakePaymentGateway`
    - `FakeOAuthVerifier`
    - `FakeEmailSender`
    - `ConsoleEmailSender`
  - Asserts that when `process.env.NODE_ENV = 'production'`, instantiating or initializing any fake adapter throws an explicit fatal configuration error.
  - Asserts that in `development` or `test`, fake adapters operate normally.

- [ ] **Step 2: Run production guards test**
  - Run `npx vitest run tests/production-guards.spec.ts`.

---

### Task 5: Quality Gates, Decision Record & Commit

**Files:**
- Modify: `docs/decisions.md`

- [ ] **Step 1: Monorepo verification**
  - Run `pnpm typecheck` (0 errors across 23 workspace packages).
  - Run `pnpm lint` (0 errors).
  - Run `npx vitest run tests/*.spec.ts`.

- [ ] **Step 2: Append decision to `docs/decisions.md`**
  - Record `D-M9-TRACKS-1-2-HARDENING` documenting E2E expansion, tenancy audit, zero-PII leakage guard, and production adapter controls.

- [ ] **Step 3: Git Commit**
  - Commit all changes with Conventional Commit: `test(hardening): add M9 E2E journeys, cross-tenant isolation audit, zero-PII scanner, and production guards`.

