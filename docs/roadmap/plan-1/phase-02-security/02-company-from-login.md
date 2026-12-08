# Phase 2, task 02: Company comes from the login, never from a header

**Why:** billing, invoices, NFC orders, print proofs and NFC chips read the company from an `x-tenant-id` header (and sometimes the person from `x-user-id`) without checking the login. Anyone can send a different company's id and read its invoices, change its plan, approve its print proofs or disable its NFC cards.

**What the user gets:** a company's billing and cards can only be seen and changed by its own members with the right role.

## Read first
- `packages/shared/src/request-auth.ts` (`RequestAuthenticator.authenticate(headers)` returns the person, their role in the requested company, and rejects non-members)
- `services/cards/src/presentation/leads.controller.ts` or another cards controller that already does this correctly (leads answer 401 without a login)
- `.agent/AGENTS.md` section 3 ("Authorisation is checked server-side by tenant and role scope")

## Files to change
- `services/payments/src/presentation/subscription.controller.ts`
- `services/payments/src/presentation/invoice.controller.ts`
- `services/payments/src/presentation/nfc-order.controller.ts` (customer routes, not ops)
- `services/cards/src/presentation/proof.controller.ts`
- `services/cards/src/presentation/nfc-chip.controller.ts`
- `services/payments/src/payments.module.ts` (provide a `RequestAuthenticator`; payments has none today)
- `apps/web-app/src/api-client.ts` (these calls must send the access token like every other authenticated call)
- tests for each controller, and `tests/security/endpoint-access.spec.ts`

## Steps
1. In each controller, replace `@Headers('x-tenant-id')` and `@Headers('x-user-id')` with the authenticated caller. The company id may still be **requested** via the header or URL, but `authenticate()` must confirm the caller is a member of it.
2. Roles: viewing billing and invoices, and changing the plan, need `owner` or `admin`. Approving a print proof and ordering cards need `owner` or `admin`. Activating one's own NFC chip needs the card's holder or an admin. Disabling and reassigning chips need `owner` or `admin`.
3. The public `GET /plans` and `GET /nfc/catalogue` stay public (list them as public in the endpoint inventory, with the reason).
4. The Razorpay webhook stays authenticated by its signature only (it already checks it with a timing-safe compare). Do not add a login to it.
5. Update the web app's API client so these calls send `Authorization: Bearer <access token>`.
6. Tests: no token gives 401; company A's admin against company B gives 403 or 404; an employee (not admin) changing the plan gives 403; the right role works.
7. Remove the fixed routes from `KNOWN_OPEN_UNTIL_PHASE_2`.

## Do not
- Do not change prices, plan logic or invoice numbering.

## Follow-up (from Phase 1, task 00)
- `services/social` accepts any reaction `kind` and uses it as a database field name. Reject anything outside `like`, `insightful`, `celebrate`, with a test.

## Done when
- `pnpm check:endpoints` passes with none of these routes in the known-open list.
- In the browser (dev stack), an owner can still open Billing and see their real plan.
- `/verify` passes.

## Proof to paste
- `pnpm check:endpoints` output.
- `curl -i -H "x-tenant-id: <another company>" http://localhost:4010/invoices` showing 401.
- Screenshot of the billing screen still working for a real owner.

## Found by the endpoint check (2026-12-08): reads do not check membership

This is the most serious finding. `checkTenantAndRole` (for example `services/organization/src/presentation/seats.controller.ts`) only compares the company ID the caller sends with the one in the address, and asks for a role only on writes. So **any signed-in person can read another company's staff list**, with names, phones and emails. The same shape answers 200 for branches, teams, departments, custom fields, cards, company profile, stats, analytics, invoices, NFC orders, relationship proposals and matched requirements.

- Every company route, reads included, must require a membership (a role) in that company: otherwise 403.
- `POST` and `GET /organization/orgs/:tenantId/kyb` have **no sign-in check at all**. Owners and admins of that company only.
- `GET /identity/flags/*`, `GET /media/media/link-preview` and `GET /social/posts/:id/comments` need a signed-in person.

The full list is `tests/security/known-open.ts`. Remove entries as you close them; `pnpm check:endpoints` fails until the list matches the code.
