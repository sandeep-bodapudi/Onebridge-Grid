# Phase 2, task 03: Fix the cross-site (CSRF) check

**Why:** the identity service's global guard (`CsrfOriginGuard`) lets any request through if it carries an `x-service-key` header with **any** value. It only checks that the header exists. Requests with no `Origin` and no cookie also pass.

**What the user gets:** sign-in sessions cannot be abused from other websites.

## Read first
- `services/identity/src/presentation/guards/csrf-origin.guard.ts`
- `services/identity/src/identity.module.ts` (where the guard is registered as `APP_GUARD`, and `INTERNAL_SERVICE_KEY`)
- Any `ServiceKeyGuard` in identity, and how internal routes check the key

## Files to change
- `services/identity/src/presentation/guards/csrf-origin.guard.ts`
- its test file (create `services/identity/tests/unit/csrf-origin.guard.spec.ts` if none exists)

## Steps
1. The service-key shortcut is allowed only when the header **equals** the configured internal service key, compared with `crypto.timingSafeEqual` (lengths checked first), and only on `/internal/` routes.
2. For state-changing requests (POST, PUT, PATCH, DELETE) that carry a session cookie (`refreshToken` or `sessionId`), require an allowed `Origin` (or `Referer`). A missing `Origin` with a session cookie is refused.
3. Requests with no cookie and no `Origin` (scripts, mobile) may pass the CSRF guard, because CSRF needs a cookie. They still have to pass the endpoint's own login check (task 01 and 02).
4. Tests: a wrong service key is refused; the right one on an internal route passes; the right one on a non-internal route is not a shortcut; a cookie request from a foreign origin is refused; a cookie request with no `Origin` is refused; a cookie request from an allowed origin passes.

## Do not
- Do not change the allowed origins list or cookie settings.

## Done when
- The new tests pass and `/verify` passes.
- Sign-in, refresh and sign-out still work in the browser (dev stack).

## Proof to paste
- Test output for the guard.
- `curl -i -X POST -H "x-service-key: wrong" http://localhost:4001/ops/impersonate` showing a refusal.
