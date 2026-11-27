# Phase 2, task 07: Ops console with real staff sign-in

**Why:** the ops console's "Sign in required" screen only hides the page. Its API calls (`apps/admin-console/src/ops-api.ts`) send no credentials at all, and they fall back to made-up data when calls fail.

**What the user gets:** OneBridge staff sign in with their own account and two-factor, and see only real data.

## Read first
- `apps/admin-console/src/ops-api.ts`, `apps/admin-console/src/ops-guard.tsx`
- `apps/admin-console/app/*/page.tsx`
- `apps/web-app/src/api-client.ts` (how the web app signs in, keeps the access token in memory and refreshes it)

## Files to change
- `apps/admin-console/src/ops-api.ts`, `apps/admin-console/src/ops-guard.tsx`, `apps/admin-console/app/layout.tsx`, a new sign-in page in `apps/admin-console/app/login/`
- `apps/admin-console/tests/*` (the 5 failing tests are fixed here or in phase 3 task 06; note which)

## Steps
1. Staff sign in through identity (email, password and two-factor; two-factor is required for every staff account). The access token is kept in memory only, never in localStorage.
2. Every ops API call sends `Authorization: Bearer <token>` and handles 401 (go to sign-in) and 403 (show "Your account does not have access to this. Ask a super admin.").
3. `OpsGuard` shows a page only when the signed-in person has the platform role that page needs (same mapping as task 01).
4. Remove every fallback that returns made-up tenants, orders, logs or flags when a call fails. Show "Could not load. Try again." instead.
5. A seed step creates one development staff account with `super_admin` (demo data, development only).

## Done when
- Signing in as a normal company owner gives "no access"; signing in as the seeded staff account shows real data.
- No ops page shows data when the services are stopped (it shows the error message).
- The admin console production build passes and `/verify` passes.

## Proof to paste
- Screenshots: sign-in, no access, a real list, the error state.
