# Phase 2, task 05: Remove the fake two-factor codes

**Why:** commit `f0483ac` added a shortcut in `MfaService.verifyTotp`: when `ENABLE_FAKE_OTP=true`, the codes `123456` and `000000` pass two-factor sign-in. Production refuses to start with that switch, but staging or a demo server with it on would let anyone past two-factor for any account.

**What the user gets:** two-factor sign-in always means a real authenticator code.

## Read first
- `services/identity/src/application/mfa.service.ts` (around line 80)
- `git show f0483ac -- services/identity/src/application/mfa.service.ts`
- `tests/e2e/totp-helper.ts` (end-to-end tests already generate real codes from the seeded secret)

## Files to change
- `services/identity/src/application/mfa.service.ts`
- any test that relied on the shortcut

## Steps
1. Remove the `ENABLE_FAKE_OTP` shortcut from `verifyTotp` completely.
2. Tests and demos use real codes generated from the seeded secret (`tests/e2e/totp-helper.ts` shows how).
3. Add a test: with `ENABLE_FAKE_OTP=true`, `verifyTotp(secret, '123456')` and `'000000'` are refused unless they happen to be the real current code.
4. The emailed and texted one-time codes in development (`fixedCode` in `identity.module.ts`) are a separate, development-only feature. Leave them, but confirm production refuses `ENABLE_FAKE_OTP` (`tests/prod-api.spec.ts`).

## Done when
- The new test passes, `/verify` passes, and the end-to-end sign-in tests still pass.

## Proof to paste
- Test output and `git diff --stat`.
