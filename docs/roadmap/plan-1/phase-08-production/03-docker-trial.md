# Phase 8, task 03: First Docker run

**Why:** the Docker image, Compose stack, Caddy and the deploy, backup and restore scripts have never been run.

**What the user gets:** nothing directly. Confidence that the server set-up works before customers arrive.

## Read first
- `docs/plans/pending-work.md` section P2 (the step-by-step trial and the known risk points)
- `Dockerfile`, `docker-compose.yml`, `deploy/Caddyfile`, `deploy/*.sh`, `deploy/DEPLOYMENT-GUIDE.md`

## Files to change
- only what the trial proves broken, plus the guide and runbook

## Steps
1. Docker must be installed (Docker Desktop or Docker Engine in WSL 2). Installing it is a download: ask the founder first.
2. Follow pending-work P2 steps 2 to 8 exactly: `.env` with generated secrets for `localhost`, `docker compose up -d --build`, `curl -k https://localhost/healthz` (every service `ok`, including the ops console), restart and down/up keep the data, backup and restore with matching counts.
3. Walk J1, J3 and J6 (Razorpay test mode) through `https://localhost`.
4. Watch the known risks: `pnpm prune --prod` and `next start`; the Mongo keyfile; `mongo-init`; `/_cards` assets; WebSockets for messages through Caddy.
5. Record image size, memory per container (`docker stats --no-stream`) and build time.

## Done when
- Every P2 step passed and the numbers are recorded; fixes are committed; `/verify` passes.

## Proof to paste
- `healthz` output, `docker stats`, backup and restore counts, screenshots of the three journeys.

## Known before the first run (2026-12-08)

The `Dockerfile` uses Node 20 and pnpm 9.15.0. The project needs the pnpm in `package.json` (`packageManager`), so `pnpm install --frozen-lockfile` would fail in Docker as it did in CI. Move the image to the Node version CI uses (24) and that pnpm version, then run the trial.
