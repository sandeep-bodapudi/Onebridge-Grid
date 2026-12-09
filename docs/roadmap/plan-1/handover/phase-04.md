# Phase 4 hand-over: New design system

## Summary

The product now has a light look (the default) and a dark look, a set of shared components built on named colour roles, and one page that shows every component in both looks. The person chooses Light, Dark or "same as my device" in Settings, Appearance, and the choice is saved with their account. The shared component library contains no hard-coded colours any more (only a company's own brand colours, kept in one file). New lint rules stop colour values, emoji and orange text from entering screens. Screens that are not yet moved to the new look are listed in a baseline file; Phase 5 rebuilds them and empties that list.

Most dashboard screens still look the way they did, because each one is rebuilt in Phase 5. Until then the dashboard frame is light, but screens that wrote their own colours (listed in the baseline) can look out of place in the light look. The admin console stays dark on purpose.

| Task | Status |
|---|---|
| 01 Founder approval of the mockups | Done (2026-12-09, "Approved as they are") |
| 02 Light and dark theme tokens | Done |
| 03 Rebuild the shared components | Done |
| 04 Component gallery and contrast tests | Done |

Branch `launch/phase-04-design`. Commits: `1dfa259` (01), `1726cbd` (02), `a8b0757` (03), and the task 04 commit that holds this note.

## `/verify` output (2026-12-09)

```text
pnpm install --frozen-lockfile : passed
pnpm lint                      : passed (0 errors)
pnpm typecheck                 : passed
pnpm test                      : every package passed; ui-kit 193 tests (14 files), web-app gallery
                                 tests 4 passed; one repo-level test needed a fix (see "What changed in a test"),
                                 re-run: tests/production-config.spec.ts 8 passed
pnpm -r run build              : passed
web-app / web-public / admin-console builds : each "Compiled successfully"
pnpm check:endpoints           : Test Files 1 passed, Tests 5 passed
pnpm check:scripts             : CI No-op Check PASSED across 23 package files
pnpm check:budgets             : LCP 413.7 ms on simulated 4G (budget 1500 ms)
dev stack /healthz             : 200 on all 15 services (4001 to 4015); /login 200; /privacy 200
                                 (public /search is 404 because search is switched off since Phase 3)
pnpm test:e2e                  : 12 passed (1.7m), desktop and Pixel 7
```

## Proof

- **Gallery** at `/dev/components` (development only). In a real browser, axe with colour-contrast checking reported **0 violations in the light look and 0 in the dark look** (43 rules passed each). The same page also passes axe in the unit tests in both looks. In a production build the page is "not found" (tested).
- Screenshots in `docs/roadmap/plan-1/handover/screens/`: `p4-gallery-light-1280.jpg`, `p4-gallery-light-375.jpg`, `p4-gallery-dark-1280.jpg`, `p4-gallery-dark-375.jpg`; theme checks `p4-light-*`, `p4-dark-*`, `p4-device-dark-login-*`, `p4-settings-appearance-dark-*`.
- Colour literals in the component library: `git grep -nE "#[0-9A-Fa-f]{6}" packages/ui-kit/src/components` finds only `visitor-card-templates.ts` (company brand colours and the avatar palette).
- **Lint baseline:** `docs/roadmap/plan-1/design-lint-baseline.json` lists **79 files with 1,080 violations** (1,017 colour values, 43 emoji, 18 orange-as-text, 2 inline styles), all in `apps/`. Phase 5 must empty it.
- The three new lint rules were checked on a throw-away file: each one fires.

## What changed in a test

`tests/production-config.spec.ts` checks that every web app route is sent to the web app by the single server and by Caddy. The new `/dev` gallery is deliberately not routed in production, so the check now skips the `dev` folder, with a comment saying why. Nothing else was weakened. Older tests that looked for old class names (for example `bg-bridge-orange`) now look for the role names (`bg-action`), and three snapshots were updated on purpose.

## Also done

- `scripts/browser-audit-runner.mjs` now checks the brand orange `#F68713` (was `#F37021`).
- Old component names still work: Button `ghost` and `destructive` behave as `quiet` and `danger`, IconButton `ghost` as `quiet`, StatusChip keeps `success`, `warning`, `error`, `info` and the others.

## Questions for the founder

1. **Field borders are faint.** The approved edge colour `#D9CFBF` is about 1.4:1 against the page, so input boxes do not reach the 3:1 that accessibility guidance (WCAG 1.4.11) asks for. They have a visible 2 px focus ring and a label, and every text colour passes. Do you want a slightly darker edge for input boxes only (for example `#A89E8E`)? This changes the approved mockup a little.
2. **Dashboard in the light look before Phase 5.** The dashboard frame is light now, but 79 screens still carry their own colours. Is it fine that some look uneven until Phase 5 moves them?
3. **Verified badge colour.** Verified uses the steel blue. Keep that?
4. Carried over from earlier phases and still open: delete about 100 GB of old test databases in `.tmp/mongo-tmp`; choose a WhatsApp provider (production will not start without one); the Phase 2 questions (repository is public, Render demo, secret-scan allow-list); Docker is not installed here, so Phase 3 task 07 stays "In progress" until the image and compose file can be built.

## Not done / honest notes

- The Docker image and compose file are still unbuilt (Phase 3 task 07).
- Screens are not restyled yet; that is Phase 5.
