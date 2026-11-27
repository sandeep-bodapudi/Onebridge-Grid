---
description: Pick up the next task from the Plan 1 task list and work on it the right way.
---

# /start-task

1. Open `docs/roadmap/plan-1/README.md`. Take the first task whose status is "To do" in the current phase. Never skip ahead to a later phase. Never work on two tasks at once.
2. Read the whole task file, then the files it lists under **Read first**.
3. Make sure you are on the phase branch (`launch/phase-NN-<name>`). If it does not exist, create it as the rules say.
4. Write a short plan in the chat: the steps you will take and the files you will touch. If the task file is unclear or seems wrong compared to the code, stop and ask. Do not guess.
5. Do the steps. Stay inside **Files to change**. Respect **Do not**.
6. Run the task's **Done when** checks, then `/verify`.
7. Commit (checks chained with `&&`), and write the hand-over section as `proof-of-done.md` says.
8. Set the task's status in the README to Done or Not done. Then start the next task in the same phase, or run `/phase-gate` if it was the last one.
