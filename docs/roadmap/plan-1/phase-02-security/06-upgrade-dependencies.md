# Phase 2, task 06: Upgrade Next.js and vulnerable packages

**Order:** this is the **first** task of Phase 2 (founder decision, 2026-12-08). The file keeps its number so links do not break.

**Why:** `pnpm audit --prod` on 2026-11-26 reported 3 critical and 17 high issues. The critical one: Next.js 14.2.35 (all three apps) has an unauthenticated remote code execution flaw in image optimisation; the fix needs Next.js 15.5.28 or later. Others: nodemailer, multer, body-parser, follow-redirects.

**What the user gets:** the servers cannot be taken over through known flaws.

## Read first
- `apps/web-app/package.json`, `apps/web-public/package.json`, `apps/admin-console/package.json` (`next` 14.2.35)
- `packages/shared/package.json` (`nodemailer` 6.9.16)
- Run `pnpm audit --prod --json` and list every critical and high item with its fixed version.
- The Next.js 15 upgrade guide (async `params`, `cookies()`, `headers()`; caching defaults; React 19).

## Files to change
- the `package.json` files that pin the affected packages, `pnpm-lock.yaml`
- app code that the Next.js 15 upgrade requires to change (route params, cookies, headers, caching)

## Steps
1. Upgrade `next` to the newest 15.x that is at least 15.5.28 in all three apps (same version in all three), and `react`, `react-dom` and `eslint-config-next` to the versions it requires.
2. Fix every build and type error the upgrade causes. Do not silence them with `any` or `@ts-ignore`.
3. Upgrade `nodemailer` to at least 10.0.6 and adapt `packages/shared/src/email/` if its API changed. Upgrade the others to their fixed versions (direct dependencies, or `pnpm.overrides` for indirect ones).
4. Check: image optimisation is not used with remote images; if `next/image` remote patterns exist, restrict them to our own domain.
5. Walk through every main screen in the browser after the upgrade (public card, company page, landing, sign-in, dashboard sections).

## Do not
- Do not change features or design in this task.

## Done when
- `pnpm audit --prod --audit-level=high` reports no high or critical issues.
- All three production builds pass and `/verify` passes.

## Proof to paste
- `pnpm audit --prod` summary before and after.
- The three build outputs and screenshots of the main screens after the upgrade.
