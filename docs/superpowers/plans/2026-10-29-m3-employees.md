# Milestone 3 (Employees) Implementation Plan: F15 CSV Import & Bulk Actions, F16 Offboarding & Handover

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Milestone 3 (Employees) covering F15 (CSV/XLSX bulk seat import with validation preview, plan limit checks, bulk seat actions, and custom fields) and F16 (employee offboarding with 1-minute access revocation, 60-second short link re-pointing, company lead/analytics continuity, admin handover summary, and departed employee public card export).

**Architecture:** Contracts in `packages/api-contracts` (OpenAPI & Events); multi-tenant domain models in `services/organization` (`ImportJob`, `BulkJob`, `CustomField`, `HandoverSummary`); inter-service token revocation in `services/identity` (`POST /internal/memberships/revoke`); short link destination re-pointing and lead transfer in `services/cards` (`POST /internal/cards/repoint`); and frontend flows in `apps/web-app` (`/people/import`, bulk actions bar, and Offboard drawer/summary).

**Tech Stack:** TypeScript strict mode, NestJS, MongoDB (`TenantScopedRepository`), `exceljs` for CSV/XLSX parsing, Next.js 14, Tailwind with `ui-kit` Span design tokens, Vitest.

**Spec:**
- `docs/onebridge-spec-pack/docs/features/F15-csv-import-bulk.md`
- `docs/onebridge-spec-pack/docs/features/F16-offboarding.md`
- `docs/plans/features-implementation-handoff.md` Section 4
- `docs/plans/pending-work.md` Section 4
- `.agent/AGENTS.md` Sections 3 & 4

---

## Global Constraints & Non-Negotiable Rules

1. **Company Ownership Rule:** Seats, cards, leads, share-back submissions, saved-contact history, card history, and analytics belong strictly to the company. Offboarding never deletes company data.
2. **Personal Export Boundary:** The departing person keeps **only** their own public card details (name, designation, public bio/links). They never receive leads, collected contacts, notes, or analytics.
3. **1-Minute Access Revocation:** Identity session tokens, refresh tokens, and memberships are revoked within 1 minute of offboarding execution.
4. **60-Second Short Link Re-point:** The NFC and QR short link is re-pointed to the chosen visitor destination (deactivated card, successor card, or company profile) within 60 seconds without re-encoding the hardware.
5. **Formula Injection Sanitization:** Spreadsheet cells starting with `=`, `+`, `-`, or `@` must be stripped or escaped and stored strictly as text.
6. **Plan Seat Limits:** Uploaded rows beyond the organization's plan seat limit are rejected with a clear RFC 7807 problem details message. No partial silent drops.
7. **Branch Manager Scope:** Branch Managers can only import, edit, or bulk-modify seats belonging to their assigned branch.
8. **Tenant Isolation:** Every database write and query carries `tenantId` enforced in `TenantScopedRepository`.
9. **Performance Benchmark:** Import of 1,000 valid rows must execute in $\le 60$ seconds against MongoDB.
10. **Design & Accessibility:** Span design tokens (`#131213` dark canvas, Bridge Orange `#f37021` fill only, Deep Orange `#A04E08` text, 44px touch targets, axe-clean).

---

## Review Focus (Edge Cases & Failure Modes)

1. **Formula Injection & XSS in Spreadsheets:** User uploads a CSV where a name or title starts with `=CMD('calc')` or `@SUM(...)`. Must be sanitized and safely stored as plain text.
2. **Duplicate Detection Collision:** CSV contains duplicate mobile or email within the file itself, or collides with existing active seats. Preview must flag exact colliding rows without creating phantom records.
3. **Over-Limit Seat Explosion:** Tenant on Starter plan (limit 5 seats) attempts to upload 20 employees. The preview must reject the over-limit rows and prohibit confirmation until upgraded or trimmed.
4. **Self-Referential or Cyclic Offboarding:** Admin chooses `redirect_successor` but picks the seat being offboarded, an offboarded seat, or a seat in another company. Must be rejected with HTTP 400.
5. **Reviewer Independence / Privacy Breach on Handover:** Departing employee attempts to call `GET /seats/{id}/handover-summary`. Must answer HTTP 403 Forbidden.

---

## Task Decomposition

### Task 1: API Contracts & Collection Registry (Contract-First)

**Files:**
- Modify: `packages/api-contracts/openapi.yaml`
- Modify: `packages/api-contracts/events.yaml`
- Modify: `packages/shared/src/mongo/collection-registry.ts`
- Modify: `packages/shared/tests/collection-classification.spec.ts`

**Steps:**
- [ ] Add OpenAPI endpoints under tag `organization`:
  - `POST /orgs/{tenantId}/seats:import` (multipart upload, returns preview)
  - `POST /imports/{id}:confirm` (confirms preview, executes creation)
  - `GET /imports/{id}` (job progress and result report)
  - `GET /orgs/{tenantId}/seats/template` (downloadable CSV/XLSX template)
  - `POST /orgs/{tenantId}/seats:bulk` (bulk actions on up to 5,000 seats)
  - `GET|POST /orgs/{tenantId}/custom-fields` and `DELETE /orgs/{tenantId}/custom-fields/{key}`
  - `POST /orgs/{tenantId}/seats/{seatId}:offboard` (visitor options, successor, message)
  - `GET /orgs/{tenantId}/seats/{seatId}/handover-summary` (admin-only retained counts)
  - `GET /orgs/{tenantId}/seats/{seatId}/personal-export` (departing employee public card export)
- [ ] Add domain event schemas in `packages/api-contracts/events.yaml`:
  - `seat.offboarded`: `{ orgId, seatId, personId, visitorOption, successorSeatId, occurredAt }`
  - `seat.bulk_action_completed`: `{ orgId, action, targetSeatIds, succeededCount, failedCount }`
  - `import.completed`: `{ orgId, importId, totalRows, createdSeatsCount, skippedCount, failedCount }`
- [ ] Run `pnpm contracts:gen` to regenerate API types and verify output.
- [ ] Register new collections in `packages/shared/src/mongo/collection-registry.ts`:
  - `import_jobs`: `tenant-scoped`
  - `bulk_jobs`: `tenant-scoped`
  - `custom_field_definitions`: `tenant-scoped`
  - `handover_summaries`: `tenant-scoped`
- [ ] Run `pnpm --filter @onebridge/shared test` to ensure `collection-classification.spec.ts` passes.

---

### Task 2: CSV/XLSX Parser, Security Sanitizer & Template Generator (`services/organization`)

**Files:**
- Modify: `services/organization/package.json` (add `exceljs`)
- Create: `services/organization/src/domain/import-sanitizer.ts`
- Create: `services/organization/src/domain/import-parser.ts`
- Create: `services/organization/src/domain/template-generator.ts`
- Create: `services/organization/tests/import-parser.spec.ts`

**Steps:**
- [ ] Install `exceljs` in `services/organization`.
- [ ] Implement formula injection sanitizer in `import-sanitizer.ts`:
  - Strips leading `=`, `+`, `-`, `@`, `\t`, `\r` from text values or prefixes with single quote `'` to neutralize formula execution in Excel/Sheets.
- [ ] Implement `import-parser.ts`:
  - Parses CSV and XLSX buffers into structured rows: `name`, `designation`, `department`, `branch`, `team`, `manager`, `mobile`, `WhatsApp`, `email`.
  - Normalizes phone numbers using `normalizePhoneToE164`.
  - Validates email formats.
  - Detects duplicate phones and emails within the file.
- [ ] Implement `template-generator.ts`:
  - Generates empty sample CSV and styled XLSX templates with sample rows clearly marked `Sample - John Doe`.
- [ ] Write tests in `import-parser.spec.ts`:
  - CSV and XLSX parsing parity.
  - Formula injection neutralization.
  - In-file duplicate detection.
  - Bad phone format rejection.
- [ ] Run tests to verify parser and sanitizer.

---

### Task 3: Import Job Repository & Dry-Run Preview (`services/organization`)

**Files:**
- Create: `services/organization/src/domain/import-job.ts`
- Create: `services/organization/src/infrastructure/mongo-import-job.repository.ts`
- Create: `services/organization/src/application/import.service.ts`
- Modify: `services/organization/src/presentation/seats.controller.ts`
- Create: `services/organization/tests/import-preview.spec.ts`

**Steps:**
- [ ] Define `ImportJobDoc` in `import-job.ts`:
  - `id`: ULID
  - `tenantId`: string
  - `fileHash`: SHA-256 hash of uploaded file
  - `status`: `'preview' | 'processing' | 'completed' | 'partial_failure' | 'failed'`
  - `totalRows`: number
  - `validRows`: number
  - `invalidRows`: number
  - `errors`: `Array<{ row: number; field: string; message: string; code: string }>`
  - `warnings`: `Array<{ row: number; field: string; message: string }>`
  - `parsedRows`: Array of validated row objects
  - `createdAt`, `updatedAt`
- [ ] Implement `MongoImportJobRepository` extending `TenantScopedRepository<ImportJobDoc>`.
- [ ] Implement `ImportService.previewImport(tenantId, fileBuffer, mimeType, actorPersonId, callerBranchId)`:
  - Validates branches against `MongoBranchRepository`. If caller is a Branch Manager, restricts rows strictly to their branch.
  - Checks duplicate phone blind index against existing organization seats.
  - Checks plan seat limit: `activeCount + validRowsToAdd <= planLimit`. If exceeded, attaches over-limit errors.
  - Saves `ImportJobDoc` with status `'preview'`.
  - Returns preview metadata: counts, error list, and sample of first 10 rows.
- [ ] Expose `POST /orgs/:tenantId/seats:import` and `GET /orgs/:tenantId/seats/template` in `SeatsController`.
- [ ] Write tests in `import-preview.spec.ts`:
  - Valid CSV returns 200 with preview counts.
  - Unknown branch flags row error.
  - Duplicate against existing seat flags error.
  - Rows exceeding plan limit flagged with clear problem details.
  - Branch Manager cannot import outside their branch.

---

### Task 4: Import Confirmation, Background Batching & Benchmark (`services/organization`)

**Files:**
- Modify: `services/organization/src/application/import.service.ts`
- Modify: `services/organization/src/presentation/seats.controller.ts`
- Create: `services/organization/tests/import-execution.spec.ts`

**Steps:**
- [ ] Implement `ImportService.confirmImport(tenantId, importId, options: { sendInvites?: boolean }, actorPersonId)`:
  - Fetches `ImportJobDoc` and checks status is `'preview'`.
  - Transitions status to `'processing'`.
  - Iterates over valid rows in batches of 50:
    - Generates derived ID `<BusinessID>-E<nnnn>` via `CounterService`.
    - Creates Seat record with title, branch, department, and card binding.
    - If `options.sendInvites` is true, generates invite token and queues invite notification per F14.
  - Updates `ImportJobDoc` progress and transitions to `'completed'`.
  - Records single audit log entry `seat.bulk_import` with created and skipped counts.
  - Publishes `import.completed` domain event.
  - Idempotent: re-confirming already completed job returns existing result.
- [ ] Implement `ImportService.getImportProgress(tenantId, importId)`:
  - Returns current status, percentage, and error report.
- [ ] Expose `POST /imports/:id:confirm` and `GET /imports/:id` in `SeatsController`.
- [ ] Write integration test in `import-execution.spec.ts`:
  - Confirms import, verifies all seats are created with derived IDs.
  - Verifies invites are dispatched when requested.
  - Idempotency test: duplicate confirmation does not create duplicate seats.
  - **1,000-Row Performance Benchmark:** Verify 1,000 rows parse and import in $\le 60$ seconds against in-memory MongoDB.

---

### Task 5: Bulk Actions & Custom Field Definitions (`services/organization`)

**Files:**
- Create: `services/organization/src/domain/bulk-job.ts`
- Create: `services/organization/src/domain/custom-field.ts`
- Create: `services/organization/src/infrastructure/mongo-bulk-job.repository.ts`
- Create: `services/organization/src/infrastructure/mongo-custom-field.repository.ts`
- Modify: `services/organization/src/application/seats.service.ts`
- Modify: `services/organization/src/presentation/seats.controller.ts`
- Create: `services/organization/tests/bulk-seats.spec.ts`

**Steps:**
- [ ] Define `BulkJobDoc` and `CustomFieldDoc` domain models.
- [ ] Implement `MongoBulkJobRepository` and `MongoCustomFieldRepository` extending `TenantScopedRepository`.
- [ ] Implement `SeatsService.executeBulkAction(tenantId, action, seatIds, payload, callerRole, callerBranchId)`:
  - Actions supported:
    - `change_template`: updates card binding template ID.
    - `move_branch`: updates `branchId` for selected seats.
    - `move_department`: updates `departmentId` for selected seats.
    - `deactivate`: sets status to `'inactive'`.
    - `resend_invites`: triggers invite resend for open invites.
  - Role enforcement: If caller is Branch Manager, verifies all target `seatIds` reside in `callerBranchId`. Fails with 403 if any seat is outside.
  - Limit: caps batch at 5,000 seat IDs.
  - Records single audit log entry with counts.
  - Publishes `seat.bulk_action_completed` event.
- [ ] Implement Custom Field CRUD:
  - Add, list, delete custom fields per company.
- [ ] Expose `POST /orgs/:tenantId/seats:bulk` and custom field routes in `SeatsController`.
- [ ] Write tests in `bulk-seats.spec.ts`:
  - Bulk template change on 100 seats.
  - Branch Manager scope restriction.
  - Deactivate bulk action updates statuses.
  - Custom field attachment.

---

### Task 6: Identity Session Revocation Hook (`services/identity`)

**Files:**
- Modify: `services/identity/src/application/auth.service.ts`
- Modify: `services/identity/src/presentation/nest-internal.controller.ts`
- Create: `services/identity/tests/integration/offboard-revocation.spec.ts`

**Steps:**
- [ ] Add `revokeCompanyAccess(personId: string, tenantId: string)` in `auth.service.ts`:
  - Locates all active sessions for `personId`.
  - Revokes sessions and invalidates refresh token families tied to `tenantId`.
  - Removes or marks membership as inactive/revoked.
- [ ] Expose internal endpoint in `nest-internal.controller.ts`:
  - `POST /internal/memberships/revoke` `{ personId: string, tenantId: string }`
  - Guarded by `x-service-key` (`ServiceKeyGuard`).
- [ ] Write integration test in `offboard-revocation.spec.ts`:
  - Signs in a user and acquires access/refresh tokens.
  - Calls `POST /internal/memberships/revoke`.
  - Verifies existing refresh token is rejected with HTTP 401 on next refresh attempt.

---

### Task 7: Cards Short Link & Visitor Re-point Hook (`services/cards`)

**Files:**
- Modify: `services/cards/src/application/cards.service.ts`
- Modify: `services/cards/src/presentation/cards.controller.ts`
- Create: `services/cards/src/presentation/internal-cards.controller.ts`
- Create: `services/cards/tests/cards-repoint.spec.ts`

**Steps:**
- [ ] Implement `CardsService.repointOffboardedCard(params)`:
  - Params: `{ tenantId, seatId, visitorOption: 'deactivated_card' | 'redirect_successor' | 'redirect_company', successorSeatId?, customMessage? }`
  - Logic:
    - Finds card by `seatId`.
    - If `deactivated_card`: sets card `status = 'inactive'`, stores `offboardedNotice = customMessage || 'No longer with the company'`. Short link points to inactive notice page.
    - If `redirect_successor`: finds successor card, re-points short link destination URL to successor's card page (`/c/:slug`).
    - If `redirect_company`: re-points short link destination URL to company profile (`/public/o/:orgSlug`).
    - Permanent short link code (`/r/:code`) remains unchanged.
- [ ] Add internal lead handover endpoint in `CardsService`:
  - `GET /internal/seats/:seatId/counts`: returns `{ leadsCount, contactsCount, cardViewsCount }`.
  - `POST /internal/seats/:seatId/transfer-leads`: reassigns seat's leads to `successorSeatId` or company manager.
- [ ] Expose routes in `internal-cards.controller.ts` guarded by `x-service-key`.
- [ ] Write tests in `cards-repoint.spec.ts`:
  - Short link destination successfully re-points to successor without changing short link code.
  - Inactive card renders custom message.
  - Lead count retrieval and transfer verification.

---

### Task 8: Offboarding Orchestration & Handover Summary (`services/organization`)

**Files:**
- Create: `services/organization/src/domain/handover-summary.ts`
- Create: `services/organization/src/infrastructure/mongo-handover-summary.repository.ts`
- Create: `services/organization/src/infrastructure/identity-offboarding.client.ts`
- Create: `services/organization/src/infrastructure/cards-offboarding.client.ts`
- Modify: `services/organization/src/application/seats.service.ts`
- Modify: `services/organization/src/presentation/seats.controller.ts`
- Create: `services/organization/tests/offboarding.spec.ts`

**Steps:**
- [ ] Define `HandoverSummaryDoc` in `handover-summary.ts`.
- [ ] Implement `MongoHandoverSummaryRepository` extending `TenantScopedRepository`.
- [ ] Implement `IdentityOffboardingClient` (`POST /internal/memberships/revoke`) and `CardsOffboardingClient` (`POST /internal/cards/repoint`, `/counts`, `/transfer-leads`).
- [ ] Implement `SeatsService.offboardSeat(tenantId, seatId, input, actorPersonId)`:
  - Validates seat status (active/invited).
  - Validates `visitorOption`. If `redirect_successor`, ensures `successorSeatId` is active, in same tenant, and not self.
  - Step 1: Revoke identity access via `IdentityOffboardingClient` (< 1 min SLA).
  - Step 2: Fetch retained data counts from Cards service.
  - Step 3: Transfer leads to successor/manager via Cards service.
  - Step 4: Re-point short link destination via Cards service (< 60s SLA).
  - Step 5: Update seat status to `'offboarded'`.
  - Step 6: Save immutable `HandoverSummaryDoc`.
  - Step 7: Record audit log entry `seat.offboarded`.
  - Step 8: Publish `seat.offboarded` domain event.
  - Step 9: Send notification to admin (with handover summary) and to departing employee (what they keep).
- [ ] Implement `SeatsService.getHandoverSummary(tenantId, seatId, requesterPersonId, requesterRole)`:
  - If `requesterRole` is not owner/admin, or if requester is the departing person: throws `403 Forbidden`.
  - Returns handover summary within 5 seconds.
- [ ] Implement `SeatsService.getPersonalCardExport(tenantId, seatId)`:
  - Returns only public card details (name, title, public links). Zero leads, zero analytics.
- [ ] Expose `POST /orgs/:tenantId/seats/:seatId:offboard`, `GET /orgs/:tenantId/seats/:seatId/handover-summary`, and `GET /orgs/:tenantId/seats/:seatId/personal-export` in `SeatsController`.
- [ ] Write integration tests in `offboarding.spec.ts`:
  - Full offboard flow executes with access revocation and short link re-pointing.
  - Retained company data counts remain intact.
  - Departing person cannot access handover summary.
  - Personal export excludes company leads.
  - Offboarded seat can later be assigned to a new person with `assignSeat`.

---

### Task 9: Web App People Management & CSV Import UI (`apps/web-app`)

**Files:**
- Create: `apps/web-app/src/features/seats/ImportModal.tsx`
- Create: `apps/web-app/src/features/seats/ImportPreviewTable.tsx`
- Create: `apps/web-app/src/features/seats/BulkActionsBar.tsx`
- Modify: `apps/web-app/src/features/seats/SeatsFeature.tsx`
- Create: `apps/web-app/src/features/seats/ImportFeature.spec.tsx`

**Steps:**
- [ ] Implement `ImportModal.tsx`:
  - Step 1: File dropzone for `.csv` and `.xlsx`. Download template link.
  - Step 2: `ImportPreviewTable.tsx` rendering valid rows, error badges (with row numbers and fix hints), warning banners, and plan seat limit alert.
  - Checkbox: "Send invites to all imported employees upon confirmation".
  - Step 3: Confirmation button triggering `POST /imports/:id:confirm` with progress arc and result summary.
- [ ] Implement `BulkActionsBar.tsx`:
  - Sticky bottom floating bar showing "X seats selected".
  - Actions: Change Template, Move Branch, Move Department, Deactivate, Resend Invites.
  - Respects Branch Manager permissions (disables seats outside manager's branch).
- [ ] Update `SeatsFeature.tsx`:
  - Add "Import CSV" button in header.
  - Add selection checkboxes to seat table.
- [ ] Write component tests in `ImportFeature.spec.tsx`:
  - File upload parses and shows preview table.
  - Error badges display on bad inputs.
  - Over-limit banner prevents confirmation.
  - Axe accessibility check passes with 0 violations.

---

### Task 10: Web App Offboarding Drawer & Handover Summary UI (`apps/web-app`)

**Files:**
- Create: `apps/web-app/src/features/seats/OffboardDrawer.tsx`
- Create: `apps/web-app/src/features/seats/HandoverSummaryModal.tsx`
- Modify: `apps/web-app/src/features/seats/SeatsFeature.tsx`
- Create: `apps/web-app/src/features/seats/OffboardFeature.spec.tsx`

**Steps:**
- [ ] Implement `OffboardDrawer.tsx`:
  - Radio options for visitor handling:
    1. Deactivate card with custom departure note.
    2. Forward to successor (searchable successor seat dropdown).
    3. Forward to company page.
  - Explanatory notice: "Access will be terminated immediately. All leads, contacts, and card analytics remain with the company."
  - Critical confirmation dialog: "Are you sure you want to offboard [Name]?"
- [ ] Implement `HandoverSummaryModal.tsx`:
  - Displays summary statistics:
    - Retained Leads count
    - Saved Contacts count
    - Card Views count
    - Successor assigned
    - Confirmation that access tokens and sessions were terminated.
- [ ] Mount Offboard action in seat table row action menu in `SeatsFeature.tsx`.
- [ ] Write component tests in `OffboardFeature.spec.tsx`:
  - Renders offboard drawer options.
  - Successor selection validation.
  - Displays handover summary upon completion.
  - Axe accessibility check passes with 0 violations.

---

### Task 11: Quality Gates, E2E Verification & Milestone Reporting

**Files:**
- Create: `docs/reviews/m3-report.md`
- Modify: `docs/decisions.md` (add `D-M3-EMPLOYEES`)
- Modify: `docs/plans/pending-work.md` (update Milestone 3 row to Done)

**Steps:**
- [ ] Run full workspace typecheck: `pnpm typecheck` (must exit 0).
- [ ] Run full workspace lint: `pnpm lint` (0 errors, 0 warnings).
- [ ] Run unit and integration tests across all packages:
  - `@onebridge/organization`: `pnpm --filter @onebridge/organization test`
  - `@onebridge/identity`: `pnpm --filter @onebridge/identity test`
  - `@onebridge/cards`: `pnpm --filter @onebridge/cards test`
  - `@onebridge/web-app`: `pnpm --filter @onebridge/web-app test`
- [ ] Run 1,000-row import benchmark test and record elapsed milliseconds.
- [ ] Log decision `D-M3-EMPLOYEES` in `docs/decisions.md`.
- [ ] Write complete implementation report in `docs/reviews/m3-report.md`.
- [ ] Update `docs/plans/pending-work.md` marking Milestone 3 as Done.
