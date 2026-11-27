---
trigger: always_on
---

# Proof of done

Earlier milestone reports said "Completed & Verified" while the app could not start, the admin build failed, and staff endpoints had no login check. These rules exist so that cannot happen again.

## A task is done only when all of this is true

1. Every step in the task file is done, and nothing outside the task's "Files to change" list was changed (or the hand-over note explains why).
2. Every check in the task's **Done when** list was run, and **passed**.
3. The `/verify` workflow (`.agent/workflows/verify.md`) passed in full, not just the tests you think are relevant.
4. The real output of those checks is pasted in the hand-over note: the last lines of each command, including the pass and fail counts. Not a summary in your own words.
5. For any change a person can see: screenshots at 375 px and 1280 px wide, in the light theme (and the dark theme once phase 4 is done), saved under `docs/roadmap/plan-1/handover/screens/`.

## Words you may not use without proof

Do not write "verified", "completed", "production ready", "sealed", "100%", "all tests pass" or "secure" in a commit message, report or hand-over note unless the pasted output in the same note proves it.

If a check fails and you cannot fix it inside the task, write **"Not done"** with the failing output. That is a good result. A false "done" is the worst result.

## Commits

- Chain checks to the commit with `&&` only: `pnpm lint && pnpm typecheck && <tests> && git commit ...`. Never use `;` or `| tail` before `git commit`, because then the commit runs even when a check fails.
- Conventional commit messages (`feat(cards): ...`, `fix(identity): ...`). One task, one or a few commits.
- End every commit message with a line naming the task file, for example `Task: docs/roadmap/plan-1/phase-02-security/01-staff-only-ops-endpoints.md`.

## Hand-over note

At the end of every task, add a section to `docs/roadmap/plan-1/handover/phase-NN.md`:

```markdown
## Task NN: <title>
**Status:** Done | Not done
**Branch and commits:** <branch>, <short hashes>
**What changed:** 3 to 6 plain sentences a non-programmer can follow.
**Proof:** <pasted command output, screenshots by file name>
**Not done or open questions:** <anything left, or "None">
**Suggestions (not done):** <ideas you had that no task asked for, or "None">
```

Then update the task's row in `docs/roadmap/plan-1/README.md` (status column).
