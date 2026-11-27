# Phase 4, task 03: Rebuild the shared components

**Why:** screens look different from each other because each feature styled itself (emojis, hard-coded hex colours, different oranges such as `#F37021`). One set of components on the new tokens makes every screen consistent.

**What the user gets:** every screen looks and behaves the same way, in light and dark.

## Read first
- `packages/ui-kit/src/components/` (existing: `Button`, `Input`, `FormField`, `Select`, `Table`, `Tabs`, `StatusChip`, `EmptyState`, `Toast`, `ConfirmDialog`, `SlideOverPanel`, `SegmentedControl`, `Skeleton`, `AppShell`, `StatTile`, `IconButton` and more)
- `docs/roadmap/design/Main.reference.html` (buttons, status labels)
- `.agent/rules/design-system.md`

## Files to change
- the components listed below in `packages/ui-kit/src/components/`, their stories and tests

## Steps
Rebuild or adjust these on the new tokens, each with light and dark, keyboard focus, 44 px targets and a test:
1. `Button`: `primary` (orange fill, `on-action` text; only one per screen), `secondary` (surface, `line-strong` border), `quiet` (link colour, no border), `danger`. Loading and disabled states.
2. `Input`, `Textarea`, `Select`, `FormField` (label above, helper text, error text below with an icon; error appears on blur, clears on edit).
3. `StatusChip`: `new`, `contacted`, `won`, `lost`, plus `live`, `invited`, `left`, `verified`. Always a word, optionally an icon.
4. `PageHeader` (new): title, one-line purpose sentence, optional main action.
5. `EmptyState`: icon, what this is, why it helps, one button.
6. `ErrorState` (new): what went wrong, what to do, "Try again".
7. `Table` and `List` with selected-row style, `Tabs` as filter chips with counts.
8. `AppShell`: the five-area side menu with counts, Settings and Help below, the signed-in person, a company switcher; a bottom bar on phones.
9. `Dialog`, `SlideOverPanel`, `Toast` on the new tokens.
10. `VerifiedBadge` (steel blue, with a tick and the word).

## Do not
- Do not restyle feature screens in this task (phase 5 does that).
- No emojis, no hard-coded colours inside components.

## Done when
- Every component above has a story, a test, and renders correctly in both themes.
- `git grep -nE "#[0-9A-Fa-f]{6}" packages/ui-kit/src/components` finds no colours except in `visitor-card-templates.ts` (customer brand colours).
- `/verify` passes.

## Proof to paste
- Test output and screenshots of the stories in light and dark.
