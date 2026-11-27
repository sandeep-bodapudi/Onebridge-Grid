# Phase 9, task 02: Accessibility and speed

**Why:** customers open cards on low-cost phones and slow networks. Many owners are not technical. The product must be fast and usable for everyone.

**What the user gets:** pages that open fast and work with large text, keyboards and screen readers.

## Files to change
- whatever the checks find, plus `scripts/check-public-budgets.mjs` and CI

## Steps
1. Automated axe checks on every launch page in both themes (add to the e2e journeys): zero serious or critical issues.
2. Keyboard-only walk through J1, J2, J4 and J6: every action reachable, focus always visible, dialogs trap and return focus.
3. Screen reader spot check (NVDA on Windows or TalkBack on Android) of the visitor card and Leads.
4. Text zoom to 200%: no lost content on the card page, Home and Leads.
5. Speed: the visitor card and company website load (largest content shown) in under 2 seconds on a simulated 4G phone; Lighthouse performance 90 or more on mobile for landing, card and company website. Budgets enforced in CI.

## Done when
- All of the above passes and the CI budget check covers the three public pages.

## Proof to paste
- axe summary, Lighthouse scores, notes from the keyboard and screen reader checks.
