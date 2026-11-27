# Phase 6, task 01: Lead status, notes and follow-up dates

**Why:** promise 2, "never miss a lead". Today a lead is only stored (`services/cards/src/domain/lead.ts` has no status, notes or follow-up date), so nobody knows which leads were contacted or closed.

**What the user gets:** every lead has a status (New, Contacted, Won, Lost), notes, and a follow-up date.

## Read first
- `services/cards/src/domain/lead.ts` (`LeadProps`: encrypted payload, `ownerSeatId`, `transferredToSeatId`; no status)
- `services/cards/src/presentation/lead.controller.ts` and the cards lead repository
- `packages/api-contracts` (the lead schemas and `LeadCreatedEvent` in `events.yaml`)
- `.agent/AGENTS.md` section 3 (contract first, additive changes, tenant scoping, encryption, no personal data in events)

## Files to change
- `packages/api-contracts` (contract first: new fields, new endpoints, new events)
- `services/cards/src/domain/lead.ts`, the lead repository, `lead.controller.ts`, tests

## Steps
1. Contract first. Add to the lead: `status` (`new`, `contacted`, `won`, `lost`; default `new`), `followUpAt` (optional date and time), `lostReason` (optional, short), `lastActivityAt`. Add a `LeadNote` (id, leadId, author person id, text up to 2,000 characters, createdAt). Note text is encrypted at rest like the lead payload, because it can contain personal details.
2. Endpoints (company-scoped, signed in):
   - `PATCH /leads/{id}` for status, follow-up date and lost reason
   - `POST /leads/{id}/notes`, `GET /leads/{id}/notes`
   - `GET /leads?status=&due=today|overdue|upcoming&owner=me|all` (paginated)
3. Who may change a lead: the card's holder, and owners or admins. Employees see only their own cards' leads; admins see all. Branch managers see their branch.
4. Events: `lead.status_changed`, `lead.follow_up_set` (ids and status only, no personal data).
5. Existing leads get `status: new` (a one-time migration script with a dry-run mode).
6. Add the new routes to the endpoint inventory as `company`; tests for access, cross-company refusal, encryption of notes, and the migration.

## Done when
- The contract tests, service tests and endpoint check pass; `/verify` passes.

## Proof to paste
- Test output and the migration dry-run output on the dev database.
