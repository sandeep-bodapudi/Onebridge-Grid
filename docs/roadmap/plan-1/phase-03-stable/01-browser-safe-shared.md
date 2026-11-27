# Phase 3, task 01: Browser-safe shared package (fixes the admin build)

**Why:** the admin app's production build fails ("Module not found: Can't resolve 'net', 'tls', 'child_process'..."). Browser code imports `@onebridge/shared`, whose main entry also exports server-only code (MongoDB client, `node:crypto`, `node:net`, `AsyncLocalStorage`). The app works in development mode only by luck.

**What the user gets:** the admin app can be built and deployed.

## Read first
- `packages/shared/package.json` (only `main`, no `exports`)
- `packages/shared/src/index.ts`
- Browser imports of `@onebridge/shared` (run `git grep -n "from '@onebridge/shared" apps/web-app/src apps/web-app/app apps/admin-console`). On 2026-11-26 they were: `features/auth/auth-errors.ts` (legal versions), `features/feed/*` and `features/requirements/PostRequirementModal.tsx` (`detectContactInfo`), `features/nfc/*` (`NFC_CATALOGUE`, `calculateNfcOrderPricing`, `NfcMaterial`), `features/rbac/CompanySwitcher.tsx` (`Role`).

## Files to change
- `packages/shared/src/browser.ts` (new): re-exports only browser-safe modules (legal versions, contact detector, NFC catalogue and pricing, roles and types, plan limits, number formatting)
- `packages/shared/package.json`: add `"exports": { ".": "./dist/index.js", "./browser": "./dist/browser.js" }` with matching `types`
- every browser import listed above: change to `@onebridge/shared/browser`
- `eslint.config.mjs`: a `no-restricted-imports` rule that forbids `@onebridge/shared` (the server entry) inside `apps/*/src`, `apps/*/app` and `packages/ui-kit`, with a message pointing to `@onebridge/shared/browser`

## Steps
1. Create `browser.ts`. Only re-export files that import nothing from `node:*`, `mongodb`, `nodemailer` or other server modules. Check each with `grep`.
2. Add the `exports` map; keep `main` for older tooling.
3. Update the imports in the apps. Type-only imports may stay on the main entry with `import type` but prefer `/browser`.
4. Add the lint rule, then run lint to make sure no browser file still imports the server entry.
5. Add a small test that imports `@onebridge/shared/browser` in a jsdom environment and fails if any server module is pulled in.

## Done when
- `pnpm --filter @onebridge/web-app build` ends with "Compiled successfully".
- All three app builds pass and `/verify` passes.

## Proof to paste
- The web-app build output (last 20 lines).
