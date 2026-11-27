# Phase 1, task 03: Automatic endpoint security check

**Why:** the November review found staff endpoints with no login check (company list, KYB approval, feature switches, NFC fulfilment, impersonation) and billing endpoints that trust a company ID sent by the browser. Unit tests did not catch it because they test the database layer, not who may call an endpoint. This check calls every endpoint the way an outsider would.

**What the user gets:** nothing visible. Protection against a whole class of security bugs, forever.

## Read first
- Every `services/*/src/presentation/*.controller.ts`
- `packages/shared/src/request-auth.ts` (how a signed-in caller is recognised)
- `services/moderation/src/presentation/ops-moderation.controller.ts` (a correct example of a staff-only check: `assertPlatformRole`)
Findings from the 2026-11-26 review that the check must cover (all must be **refused** after phase 2):
- `GET /organization/ops/tenants`, `GET /organization/ops/kyb`, `POST /organization/ops/kyb/:id/decide`
- `GET|PUT /identity/ops/flags...`, `POST /identity/ops/impersonate`, `GET /identity/ops/students` with a normal user's token
- `/payments/ops/nfc-orders/*`, `/payments/subscriptions*`, `/payments/invoices*`, `/payments/nfc/orders*` with only an `x-tenant-id` header
- `/cards/nfc/proofs/*`, `/cards/nfc/chips/*` with only `x-tenant-id` and `x-user-id` headers

## Files to change
- `tests/security/endpoint-access.spec.ts` (new)
- `tests/security/endpoint-inventory.ts` (new)
- `package.json` (script `check:endpoints`)
- `.github/workflows/ci.yml` (run it)

## Steps
1. Build an **inventory** of every route: read each controller's `@Controller()` prefix and `@Get/@Post/@Put/@Patch/@Delete` paths (a small parser over the source is fine). Store each route with a classification:
   - `public`: meant for anyone (card pages, short links, company pages, search for public data, sign-in and sign-up, health). Each public route needs a one-line reason in the inventory.
   - `internal`: needs the `x-service-key` service key.
   - `member`: needs a signed-in person.
   - `company`: needs a signed-in member of the company in the URL or body.
   - `staff`: needs a platform role (`ops_reviewer`, `fulfilment`, `support`, `super_admin`).
2. The test fails if a route exists in the code but not in the inventory. New endpoints then must be classified on purpose.
3. Start each service in-process (their `createApp` with a memory MongoDB, as the services' own tests do) and, for every route that is not `public`:
   - Call it with no headers: must be 401 (or 403).
   - Call it with forged headers only (`x-tenant-id`, `x-user-id`, `x-service-key: anything`, `Origin` omitted): must be 401 or 403.
   - For `staff` routes: call with a valid normal member's token: must be 403.
   - For `company` routes: call with a valid member token of company A against company B: must be 403 or 404, and must not return company B's data.
4. Add `"check:endpoints": "vitest run tests/security"` and a CI step for it.
5. Commit the check **with the current failures marked as expected failures** (`it.fails` or a skip list named `KNOWN_OPEN_UNTIL_PHASE_2`). Phase 2 tasks remove entries from that list one by one. The list must be empty at the end of phase 2.

## Do not
- Do not fix the endpoints in this task. Phase 2 does that.
- Do not classify a route as `public` to make the test pass. When in doubt, ask.

## Done when
- `pnpm check:endpoints` runs in CI.
- Removing any entry from `KNOWN_OPEN_UNTIL_PHASE_2` makes the check fail (this proves the check sees the hole).
- The inventory lists every route; the test fails when you add a dummy route without classifying it (try it, then revert).

## Proof to paste
- `pnpm check:endpoints` output, with the number of routes checked and the known-open list.
- The output of the dummy-route experiment.
