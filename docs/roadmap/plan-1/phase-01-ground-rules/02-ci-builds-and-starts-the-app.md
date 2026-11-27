# Phase 1, task 02: CI builds and starts the real app

**Why:** in November the admin app could not be built and the services crashed on start, yet every unit test passed and the reports said "verified". CI must check what customers will actually run. Also, CI today only runs for pull requests into `main`, so no phase branch is ever checked.

**What the user gets:** nothing visible. Broken builds can no longer slip through.

## Read first
- `.github/workflows/ci.yml`
- `scripts/prod-api.mjs` (the production API runner and its `/healthz`)
- `scripts/dev.mjs`
- `package.json` scripts

## Files to change
- `.github/workflows/ci.yml`
- `package.json` (new script `check:start`)
- `scripts/check-start.mjs` (new)

## Steps
1. In `ci.yml`, run the workflow on `pull_request` for **all** branches and on `push` to `main`, `feat/**` and `launch/**`.
2. In the `validate` job, after "Build Workspace Packages", build **all** services (`pnpm -r --filter "./services/**" run build`) and **all three** apps (`web-app`, `web-public`, `admin-console`), each as its own named step so a failure names the app.
3. Write `scripts/check-start.mjs`:
   - Starts `node scripts/prod-api.mjs` with a MongoDB from `mongodb-memory-server` and the minimum safe test settings (generated secrets, `AUTH_METHODS=email`, `NODE_ENV=production` where the runner allows stand-ins for local checks only, otherwise `NODE_ENV=test`; read the runner's start-up checks and choose settings that do not weaken them).
   - Polls `http://127.0.0.1:<PORT>/healthz` for up to 90 seconds and fails unless the answer is 200 and **every** service in the JSON is `ok`.
   - Prints the service list and stops everything on exit, success or failure.
4. Add `"check:start": "node scripts/check-start.mjs"` to `package.json`, and a CI step "Start the API and check health" that runs it after the builds.
5. Do the same check for the two Next apps: start `next start` for `web-app` and `web-public` on free ports and request `/login` and `/search`; each must answer 200.

## Do not
- Do not remove or weaken any existing CI step (audit, secret scan, budgets, e2e).
- Do not relax any start-up check in `prod-api.mjs` to make the script pass.

## Done when
- A pull request from the phase branch triggers CI.
- CI fails if you deliberately break an import in any service (try it on a throwaway commit, then revert it), and passes again after the revert.
- `pnpm check:start` passes locally and prints every service as `ok`.

## Proof to paste
- Link to the CI run on the pull request, with the job list.
- Local output of `pnpm check:start`.
- The failing CI run from the deliberate break (link), then the passing one.
