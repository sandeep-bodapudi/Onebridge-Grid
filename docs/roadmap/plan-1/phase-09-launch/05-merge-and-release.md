# Phase 9, task 05: Merge and release

**Why:** all launch work lives on feature branches. `main` is still months behind (144 commits on 2026-11-26).

**What the user gets:** the launch version, released.

## Steps
1. Update `docs/plans/pending-work.md` and `.agent/AGENTS.md` so they describe the product as it is now (remove stale "Not started" rows; point to the roadmap).
2. With the founder's approval only: open one pull request from the launch integration branch into `main`. CI must be fully green. The founder (or the senior engineer) merges it. The agent never merges into `main` itself.
3. Tag the merged commit `v1.0.0` and write release notes in plain words: what OneBridge does at launch.
4. Deploy the tagged commit to production with `deploy/deploy.sh` and run the smoke test.
5. Keep Plan 2 features switched off.

## Done when
- `main` contains the launch, it is tagged, deployed, and the smoke test passed; the founder signs off the launch in writing.

## Proof to paste
- Pull request link, tag, smoke test output, and the founder's sign-off message.
