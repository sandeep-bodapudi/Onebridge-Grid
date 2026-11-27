# Phase 4, task 04: Component gallery and contrast tests

**Why:** the founder and future agents need one place to see every component in both themes, and contrast must be checked automatically, not by eye.

**What the user gets:** nothing directly. Consistent, readable screens.

## Files to change
- `apps/web-app/app/dev/components/page.tsx` (new, development only; returns 404 in production builds)
- `packages/ui-kit/tests/contrast.spec.ts` (new or extended)
- `eslint.config.mjs` (rules below)

## Steps
1. A gallery page showing every ui-kit component in every variant and state, with a light and dark switch.
2. An automated accessibility check (axe, already a dev dependency through `jest-axe`) on the gallery in both themes: zero violations.
3. Lint rules for app code (`apps/*/src`, `apps/*/app`):
   - no hex colour literals in `className` or `style` (customer brand colours are passed as data, not literals);
   - no emoji characters in JSX text;
   - the orange token never used as text colour (`text-bridge-orange` or the new `text-action` class are forbidden).
4. Fix what the new lint rules find in `packages/ui-kit`. App screens get fixed in phase 5; until then, list the app violations in a baseline file that phase 5 must empty.
5. **Follow-up (from Phase 1, task 00):** `scripts/browser-audit-runner.mjs` checks `#F37021`; update it to the brand orange `#F68713`.

## Done when
- The gallery shows every component in both themes, axe reports zero violations, and `/verify` passes.

## Proof to paste
- Gallery screenshots (light and dark), axe output, the lint baseline size.
