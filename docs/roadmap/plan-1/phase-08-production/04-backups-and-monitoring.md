# Phase 8, task 04: Backups, monitoring and error tracking

**Why:** customers' cards and leads must never be lost, and problems must be noticed before customers report them.

**What the user gets:** data is backed up every day, restore is proven, and the team hears about problems quickly.

## Read first
- `deploy/backup.sh`, `deploy/restore.sh`, `deploy/RUNBOOK.md`
- the logging setup in `packages/shared` (correlation IDs, no personal data)

## Files to change
- `deploy/*`, `deploy/RUNBOOK.md`, the services' error reporting setup

## Steps
1. Daily encrypted backups to the founder's S3-compatible bucket, keeping 30 daily and 12 monthly copies. A monthly restore test into a separate database, with the record counts compared, written to the runbook.
2. Uptime check on `/healthz` and the public card page every minute (a simple external service the founder chooses), alerting the founder by email and WhatsApp.
3. Error tracking for the services and apps (the founder chooses a provider, or a self-hosted option). Personal data is stripped before sending (test it).
4. Log rotation and disk-space alerts on the server.
5. The runbook says, in plain steps: what to do when the site is down, when a backup failed, and how to restore.

## Done when
- A restore from a real backup was tested, an alert was received from a deliberately stopped service, and an error appeared in error tracking without personal data.

## Proof to paste
- Restore counts, the alert, the error tracking screenshot.
