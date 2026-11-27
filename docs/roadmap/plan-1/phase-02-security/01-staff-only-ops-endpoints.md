# Phase 2, task 01: Staff-only check on every ops endpoint

**Why:** anyone on the internet can list every company, approve or reject business verification, change feature switches and move NFC orders through fulfilment. Only OneBridge staff may do these things.

**What the user gets:** companies' data and verification status can only be changed by OneBridge staff.

## Read first
- `packages/shared/src/rbac/roles.ts` (`PLATFORM_ROLES`: `ops_reviewer`, `fulfilment`, `support`, `super_admin`)
- `packages/shared/src/rbac/guard.ts` (`assertPlatformRole`)
- `packages/shared/src/request-auth.ts` (`RequestAuthenticator`, `platformRoles` on the caller)
- `services/moderation/src/presentation/ops-moderation.controller.ts` lines 40 to 60: the correct pattern to copy

## Files to change
- `packages/shared/src/rbac/staff-guard.ts` (new): one reusable NestJS guard or helper `requireStaff(req, roles)` built on `RequestAuthenticator` and `assertPlatformRole`, returning the staff person's id
- `packages/shared/src/index.ts` (export it)
- `services/organization/src/presentation/kyb.controller.ts` (`ops/kyb`, `ops/kyb/:id`, `ops/kyb/:id/decide`, `ops/tenants`)
- `services/identity/src/presentation/feature-flag.controller.ts` (`ops/flags`, `ops/flags/:key`)
- `services/identity/src/presentation/ops-student.controller.ts` (today it accepts **any** signed-in user)
- `services/payments/src/presentation/nfc-order.controller.ts` (every `ops/nfc-orders` route)
- `services/notifications/src/presentation/ops-notifications.controller.ts`
- The services' modules, to provide the authenticator where it is missing
- `tests/security/endpoint-access.spec.ts` (remove these routes from `KNOWN_OPEN_UNTIL_PHASE_2`)

## Steps
1. Write the shared helper. Required roles per area:
   - Business verification and company list: `ops_reviewer` or `super_admin`
   - Student review: `ops_reviewer` or `super_admin`
   - Feature switches: `super_admin` only
   - NFC fulfilment: `fulfilment` or `super_admin`
   - Notification delivery logs: `support` or `super_admin`
2. Apply it to every route above. The staff person's id comes from the verified login and is recorded as the reviewer or changer. Remove `updatedBy`, `checkedBy`, `dispatchedBy` and similar fields from request bodies; take them from the login.
3. Record every staff action in the audit log (who, what, when, which company), with no personal data of customers in the log line.
4. Add unit tests per controller: no token gives 401; a normal member's token gives 403; the right staff role gives 200.
5. Remove the fixed routes from `KNOWN_OPEN_UNTIL_PHASE_2`.

## Do not
- Do not change what these endpoints return to staff.
- Do not add new staff features.

## Done when
- `pnpm check:endpoints` passes with none of these routes in the known-open list.
- `/verify` passes.

## Proof to paste
- `pnpm check:endpoints` output.
- `curl -i http://localhost:4002/ops/tenants` (no login) showing 401, run against the dev stack.
