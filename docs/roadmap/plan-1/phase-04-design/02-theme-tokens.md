# Phase 4, task 02: Light and dark theme tokens

**Why:** today the admin app is always dark (the `.dark` class on `<html>`) and the public site is light, with separate values. The new design needs one set of roles, with light and dark values, that every app uses.

**What the user gets:** a light, professional look by default, and a dark option that follows the phone or computer setting.

## Read first
- `packages/ui-kit/src/styles/tokens.css` (current tokens and the `.dark` block)
- `packages/ui-kit/tailwind.config.ts` (`darkMode: ['variant', '&:is(.dark *):not(.light *)']`)
- `apps/web-app/app/layout.tsx`, `apps/web-public/app/layout.tsx`, `apps/admin-console/app/layout.tsx`
- `.agent/rules/design-system.md` (the token table is the specification)

## Files to change
- `packages/ui-kit/src/styles/tokens.css`, `packages/ui-kit/tailwind.config.ts`, `packages/ui-kit/tests/tailwind-scale.spec.ts`
- `packages/ui-kit/src/theme/ThemeProvider.tsx` (new), `packages/ui-kit/src/index.tsx` (export it)
- the three app layouts
- `docs/decisions.md` (note under `D-UI-LIGHT-FIRST`)

## Steps
1. Define CSS variables by **role** (`--page`, `--surface`, `--line`, `--line-strong`, `--text`, `--text-muted`, `--selected`, `--action`, `--on-action`, `--link`, status colours) with light values on `:root` and dark values under `[data-theme="dark"]`, plus `@media (prefers-color-scheme: dark)` for `:root:not([data-theme="light"])`.
2. Map them in Tailwind as semantic colours (`bg-page`, `bg-surface`, `text-muted`, `border-line`...). Keep the old token names working as aliases for now, so nothing breaks before phase 5 rebuilds the screens.
3. `ThemeProvider`: the person's choice (Light, Dark, Device), stored with their account settings (not localStorage-only), applied as `data-theme` on `<html>` before first paint to avoid a flash.
4. Remove the forced `.dark` class from the web app layout. Light is the default everywhere.
5. Every text and background pair in the table passes WCAG AA (4.5:1 for text, 3:1 for large text and borders that carry meaning). Write a test that checks each pair.

## Done when
- The apps load light by default; switching the device to dark switches them; the person's choice overrides the device.
- The contrast test passes and `/verify` passes.

## Proof to paste
- Screenshots of the same screen in light and dark, the contrast test output.
