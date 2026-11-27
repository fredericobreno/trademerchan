# release/02 · Remove the prototype

- **Depends on:** every task with UI

## Goal

Delete `apps/prototype` once every screen exists in `apps/web`.

## Scope

- Check each prototype route against the web app; list any gap before deleting.
- Remove `apps/prototype`, its entry in `.claude/launch.json` and the prototype-specific Biome override if no longer needed.
- Update the task files that link to prototype paths (or leave them as history; decide with the user).

## Acceptance criteria

- [x] `pnpm build`, `pnpm lint` and the E2E suite pass without the prototype.
- [x] Every one of the 30 prototype routes exists in `apps/web` (checked on 2026-11-27); the `prototype` branch and `apps/prototype` were removed.

## Dependencies to confirm

- None.
