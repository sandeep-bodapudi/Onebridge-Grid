# Phase 2, task 04: Impersonation done properly

**Why:** `POST /identity/ops/impersonate` creates an impersonation session and token for any person, for anyone, with no login. Today the token is rejected elsewhere only because it lacks `type: 'access'`, which also means the feature does not work. If someone "fixes" the token, it becomes a full account takeover.

**What the user gets:** OneBridge support can help a customer by seeing what they see, only with that customer's recorded consent, for at most 30 minutes, and the customer can see it happened.

## Read first
- `services/identity/src/presentation/impersonation.controller.ts`
- `services/identity/src/application/impersonation.service.ts`
- `services/identity/src/domain/impersonation.ts`
- `packages/shared/src/request-auth.ts` (`verifyAccessToken`)

## Files to change
- the three identity files above
- `packages/shared/src/request-auth.ts` (recognise impersonation tokens)
- the web app shell (a visible banner, see step 5)
- tests

## Steps
1. Starting, ending and validating a session needs the `support` or `super_admin` staff role (use the helper from task 01). `adminPersonId` comes from the login, never from the body.
2. Consent: the target company's owner or admin must have approved a support request first (store the approval with a timestamp). `consentTicket` must reference that approval; free text is refused.
3. The token is a normal access token (`type: 'access'`) with extra claims `impersonatedBy` and `impersonationSessionId`, expiring at the session's end (30 minutes at most).
4. `verifyAccessToken` in shared checks impersonation tokens against the session store (through an internal identity call with a short cache): an ended or expired session is refused at once.
5. While impersonating, every page shows a banner: "OneBridge support is viewing this account as <name>. Ends at <time>." Impersonated sessions cannot change billing, passwords, two-factor settings or owners.
6. Audit: start, every write action, and end are recorded in the company's audit log, visible to the owner.
7. Tests: no login gives 401; a member token gives 403; staff without consent gives 403; staff with consent works; a terminated session's token is refused; billing changes are refused while impersonating.

## Do not
- Do not let impersonation bypass two-factor or password checks for the staff member themselves.

## Done when
- `pnpm check:endpoints` passes with the impersonation routes removed from the known-open list.
- The full flow works in the browser on the dev stack (request, consent, start, banner, end), with screenshots.
- `/verify` passes.

## Proof to paste
- Test output, the endpoint check output, and the screenshots.
