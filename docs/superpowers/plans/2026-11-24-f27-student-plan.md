# Feature 27 (Student Plan) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement F27 (Student Plan) enabling verified college students in India to receive a free personal professional card and identity (`OB-S<6 char base32>`) with institutional allowlist email OTP verification, college ID upload, ops queue senior review fallback, 30-day privacy auto-purge, and feature-flag gating (`student_plan`).

**Architecture:**
1. **Shared Foundation & Contracts (`packages/shared`, `packages/api-contracts`):** Crockford Base32 ID generation for `OB-S` student identifiers in `business-id.ts`; global collection registrations for `students` and `institution_allowlist` in `collection-registry.ts`; OpenAPI schemas and events in `openapi.yaml` and `events.yaml`.
2. **Identity Student Engine (`services/identity`):**
   - Allowlist domain validator rejecting freemail domains and validating `.ac.in` / `.edu` / recognized universities.
   - Email OTP verification flow using existing `email_codes` infrastructure.
   - Student repository with unique constraint on `personId` (one active student plan per person).
   - Document upload handling with `needsSeniorReview` detection for colleges lacking official email domains.
   - Ops decision workflow emitting `student.verification_decided`.
   - Automated 30-day privacy purge job removing ID card images post-decision.
   - Controllers for student self-service (`/students/*`) and ops console review (`/ops/students/*`), gated behind feature flag `student_plan`.
3. **Frontend Integration (`apps/web-app`, `apps/admin-console`):**
   - API client bindings in `apps/web-app/src/api-client.ts`.
   - Student verification review view in `apps/admin-console`.

**Tech Stack:** TypeScript strict mode, NestJS, MongoDB (`GlobalRepository`), Vitest, OpenAPI 3.1.

**Spec:**
- `docs/onebridge-spec-pack/docs/features/F27-student-plan.md`
- `.agent/AGENTS.md` Sections 2 & 8
- `docs/plans/remaining-implementation-guide.md` Step 19

---

## Global Constraints

1. **ID Format:** Student accounts receive an immutable identifier of format `OB-S<6 char base32>` (e.g. `OB-S7KQ2MX`) using Crockford Base32.
2. **Verification Invariant:** Verification requires both:
   - College email OTP (domain must be in institutional allowlist; freemail domains like gmail/yahoo/outlook are strictly rejected).
   - College ID card upload, reviewed in ops queue within 48 hours.
3. **No-Email-Domain Fallback:** For colleges without official domains, student uploads ID + second proof (bonafide letter or fee receipt), automatically routed to senior review (`needsSeniorReview: true`).
4. **One Plan Per Person:** Only one active student plan per person (`personId`).
5. **30-Day Document Auto-Purge:** ID card images are stored in a dedicated encrypted path and strictly purged (nullified) 30 days after decision.
6. **Feature Flag:** All student self-service endpoints are gated behind `student_plan`.
7. **Span Design System:** Bridge Orange (`#F37021`) as button fill with Charcoal (`#1B2A4A`) text, Deep Orange (`#A04E08`) on light surfaces, minimum 44px touch targets.

---

## Review Focus (Edge Cases & Failure Modes)

1. **Freemail Domain Bypass Attempt:** A user attempts to submit `user@gmail.com` or `user@outlook.com` to `/students/verify-email`. The service must immediately reject with 400 Problem (`freemail_not_permitted`).
2. **Duplicate Active Student Application:** A student with an existing pending or approved registration attempts to apply with a second email or account. The repository must prevent duplicates on `personId` with 409 Conflict (`student_already_registered`).
3. **College Lacking Email Domain:** When a college does not provide student email, the user provides a secondary document (bonafide certificate/fee receipt). The system must skip email OTP, set `needsSeniorReview = true`, and display senior review priority in the ops console.
4. **Post-Approval Data Tampering:** Once approved, the student attempts to modify `institution` or `course` via `PATCH /students/me`. The service must reject with 400 Problem (`verified_fields_locked`).
5. **Privacy Purge Boundary:** 30 days after approval or rejection, the purge routine executes. The record keeps verification audit history and student ID, but ID document URLs are permanently scrubbed.

---

## Task Decomposition

### Task 1: Shared Foundation (Student ID Minting, Collection Registry, OpenAPI & Events)

**Files:**
- Modify: `packages/shared/src/business-id.ts`
- Modify: `packages/shared/tests/business-id.spec.ts`
- Modify: `packages/shared/src/mongo/collection-registry.ts`
- Modify: `packages/shared/tests/collection-classification.spec.ts`
- Modify: `packages/api-contracts/openapi.yaml`
- Modify: `packages/api-contracts/events.yaml`

- [ ] **Step 1: Add failing tests for `generateStudentId` and `validateStudentId`** in `packages/shared/tests/business-id.spec.ts`.
- [ ] **Step 2: Implement `generateStudentId` and `validateStudentId`** in `packages/shared/src/business-id.ts`.
- [ ] **Step 3: Register `students` and `institution_allowlist`** in `packages/shared/src/mongo/collection-registry.ts` and update `collection-classification.spec.ts`.
- [ ] **Step 4: Update `openapi.yaml`** with schemas and routes for `/students/verify-email`, `/students/verify-email:confirm`, `/students/verify-id`, `/students/me`, `/ops/students`, `/ops/students/{id}/decide`.
- [ ] **Step 5: Update `events.yaml`** with `student.verification_decided` and `student.id_purged`.
- [ ] **Step 6: Run contracts generator and test suite** (`pnpm contracts:gen` and `pnpm --filter @onebridge/shared test`).

---

### Task 2: Student Domain & Allowlist Engine in `services/identity`

**Files:**
- Create: `services/identity/src/domain/student.ts`
- Create: `services/identity/src/domain/institution-allowlist.ts`
- Create: `services/identity/tests/institution-allowlist.spec.ts`

- [ ] **Step 1: Write unit tests for institutional domain allowlist and freemail blocking.**
- [ ] **Step 2: Implement domain logic and allowlist checker** in `services/identity/src/domain/institution-allowlist.ts` (accepting `.ac.in`, `.edu`, `.edu.in`, and verified institutions, blocking `gmail.com`, `yahoo.com`, `hotmail.com`, `outlook.com`).
- [ ] **Step 3: Define `StudentVerification` domain model and status transitions** in `services/identity/src/domain/student.ts`.

---

### Task 3: Student Repository & Service in `services/identity`

**Files:**
- Create: `services/identity/src/infrastructure/mongo-student.repository.ts`
- Create: `services/identity/src/application/student.service.ts`
- Create: `services/identity/tests/student.service.spec.ts`

- [ ] **Step 1: Write unit tests for `StudentService`** covering:
  - Email OTP generation and verification.
  - Secondary proof submission with `needsSeniorReview: true`.
  - Duplicate person check (preventing multiple registrations).
  - Ops approve and reject decisions emitting `student.verification_decided`.
  - Field locking (preventing institution/course changes once approved).
  - 30-day ID document purge.
- [ ] **Step 2: Implement `MongoStudentRepository`** with indexes on `id`, `personId`, `studentId`, `status`, and `collegeEmail`.
- [ ] **Step 3: Implement `StudentService`** with OTP delivery, verification state machine, ID document purge, and event emission.

---

### Task 4: Student Controllers & Feature Flag in `services/identity`

**Files:**
- Create: `services/identity/src/presentation/student.controller.ts`
- Create: `services/identity/src/presentation/ops-student.controller.ts`
- Modify: `services/identity/src/identity.module.ts`
- Modify: `services/identity/tests/identity-api.spec.ts`

- [ ] **Step 1: Implement `StudentController`** handling `/students/verify-email`, `/students/verify-email:confirm`, `/students/verify-id`, `/students/me`, enforcing `student_plan` feature flag.
- [ ] **Step 2: Implement `OpsStudentController`** handling `/ops/students` and `/ops/students/:id/decide`.
- [ ] **Step 3: Wire `StudentModule` providers and controllers** into `services/identity/src/identity.module.ts`.
- [ ] **Step 4: Run `services/identity` test suite** to ensure 100% pass.

---

### Task 5: Web App Client & Ops Console UI

**Files:**
- Modify: `apps/web-app/src/api-client.ts`
- Create: `apps/admin-console/src/StudentQueueView.tsx`
- Create: `apps/admin-console/app/students/page.tsx`
- Create: `apps/admin-console/tests/student-queue.spec.tsx`

- [ ] **Step 1: Add student API methods to `apps/web-app/src/api-client.ts`** (`submitStudentEmail`, `confirmStudentEmail`, `submitStudentId`, `getStudentMe`, `updateStudentMe`).
- [ ] **Step 2: Implement `StudentQueueView.tsx` and route `/students` in `apps/admin-console`** for ops review.
- [ ] **Step 3: Write component test in `apps/admin-console/tests/student-queue.spec.tsx`**.
- [ ] **Step 4: Verify typecheck and tests across `admin-console` and `web-app`**.

---

### Task 6: Monorepo Quality Gates, Decisions & Commit

**Files:**
- Modify: `docs/decisions.md` (Add `D-F27-STUDENT-PLAN`)
- Modify: `deploy/Caddyfile` (Add `/students` to admin matcher if needed)

- [ ] **Step 1: Run `pnpm typecheck` across all 23 projects.**
- [ ] **Step 2: Run `pnpm lint` across the monorepo.**
- [ ] **Step 3: Run targeted test suites.**
- [ ] **Step 4: Commit all F27 additions with Conventional Commit.**
