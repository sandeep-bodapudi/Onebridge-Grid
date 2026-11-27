# Phase 4, task 01: Founder approval of the mockups

**Why:** the founder rejected the current look. The new concept ("Clear and calm", light first) was mocked up on 2026-11-26. No screen is rebuilt until the founder approves.

**What the user gets:** a design the founder chose, not one an agent invented.

## Read first
- `docs/roadmap/design/README.md` and every `*.reference.html` there
- `.agent/rules/design-system.md`
- `docs/decisions.md` entry `D-UI-REDESIGN` (the dark redesign this replaces)

## Files to change
- `docs/decisions.md` (new entry)
- `docs/roadmap/design/README.md` (record the approval)

## Steps
1. Ask the founder in the chat: "Are the Plan 1 mockups approved as they are? List any changes." Wait for the answer. Do not continue without it.
2. Record their answer and any changes in `docs/roadmap/design/README.md` under "Approval".
3. Add `D-UI-LIGHT-FIRST` to `docs/decisions.md`: light theme by default, dark as an option, the "Clear and calm" concept, the five-area menu, and that it replaces the always-dark look from `D-UI-REDESIGN`. Keep the D-UI-REDESIGN text; mark it "replaced by D-UI-LIGHT-FIRST".
4. If the founder asked for changes that affect `.agent/rules/design-system.md`, update the rules file in the same commit.

## Done when
- The founder's approval (their words, with the date) is recorded.

## Proof to paste
- The founder's message, quoted.
