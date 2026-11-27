# release/12 · Backups and monitoring

- **Depends on:** release/11

## Goal

Know when production is down, and be able to restore data.

## Scope

- **Database:** managed backups with point-in-time recovery (release/09); write the restore procedure in `docs/deploy.md` and do one restore into a scratch database, checking row counts.
- **Images:** S3 versioning on (release/09); lifecycle rule for old versions (e.g. 90 days).
- **Uptime:** an external monitor (e.g. UptimeRobot or Better Stack) on `https://<tenant>.<domain>/healthz` and on the login page, alerting by e-mail or chat.
- **Errors:** GlitchTip alerts for new issues (API and web).
- **Logs:** Docker log rotation on the VPS (`max-size`, `max-file`); `docker compose logs` is enough at this volume.
- **Disk and certificates:** alert at 80% disk; Caddy renews certificates by itself, so the uptime check on HTTPS covers expiry.

## Acceptance criteria

- [ ] Stopping the API container triggers an uptime alert within 5 min.
- [ ] A thrown test error shows up in GlitchTip with the release SHA.
- [ ] The restore test is written down with its date and result.
