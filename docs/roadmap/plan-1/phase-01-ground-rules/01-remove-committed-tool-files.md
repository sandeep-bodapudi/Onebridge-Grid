# Phase 1, task 01: Remove committed tool files

**Why:** about 400 files of AI tool skills (`.agents/`), a personal launch config (`.claude/launch.json`) and `skills-lock.json` were committed by earlier agents. They are not part of the product, they make reviews noisy, and the founder asked that `.claude/` is never committed.

**What the user gets:** nothing visible. A clean repository that is easier and safer to review.

## Read first
- `.gitignore`
- `git ls-files .agents .claude skills-lock.json | head`

## Files to change
- Remove from git (keep them on disk): `.agents/`, `.claude/launch.json`, `skills-lock.json`
- `.gitignore`

## Steps
1. `git rm -r --cached .agents .claude/launch.json skills-lock.json` (this removes them from git only; the files stay on disk).
2. Add to `.gitignore`, each on its own line: `.agents/`, `.claude/`, `.superpowers/`, `skills-lock.json`, `vitest.noswc.config.ts`, `**/vitest.noswc.config.ts`.
3. Check nothing in the repo imports or reads those paths: `git grep -n "\.agents/\|skills-lock"` must show only `.gitignore`.
4. Commit: `chore: stop tracking local AI tool files`.

## Do not
- Do not delete the files from disk. Other tools on this machine use them.
- Do not touch `.agent/` (singular). It holds the project rules and must stay committed.

## Done when
- `git ls-files .agents .claude skills-lock.json` prints nothing.
- `.agent/rules/` and `.agent/workflows/` are still tracked.
- `/verify` steps 1 to 4 pass.

## Proof to paste
- Output of `git ls-files .agents .claude skills-lock.json | wc -l` (must be 0).
- `git show --stat HEAD | tail -3`.
