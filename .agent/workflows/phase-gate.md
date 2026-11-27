---
description: Close a phase and stop for the founder's review before the next phase starts.
---

# /phase-gate

Run this when every task in the current phase is Done (or the phase cannot continue).

1. Run `/verify` once more on the phase branch, from a clean checkout (`git stash list` empty, `git status` clean).
2. Complete `docs/roadmap/plan-1/handover/phase-NN.md`:
   - A summary at the top: what the customer or employee gets from this phase, in 3 to 5 plain sentences.
   - A table of tasks with Done or Not done.
   - The full `/verify` output from step 1.
   - Screenshots for every screen that changed (375 px and 1280 px; light and dark from phase 4 on).
   - Open questions for the founder, numbered.
3. Push the branch to `origin`. Open a pull request into `feat/vps-auth` (or the integration branch the founder named). Never into `main`. Title: `Plan 1, phase NN: <name>`. The body is the summary and the task table.
4. **Stop.** Do not start the next phase. Write in the chat: "Phase NN is ready for review: <pull request link>". Wait until the founder says the phase is approved.
