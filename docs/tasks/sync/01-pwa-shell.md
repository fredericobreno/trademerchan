# sync/01 · PWA shell

- **Depends on:** branding/01, foundation/06
- **Rules:** [technical.md › Apps cliente](../../technical.md#apps-cliente), [technical.md › Sincronização offline](../../technical.md#sincronização-offline), [technical.md › White-label](../../technical.md#white-label)

## Goal

The app installs as a PWA with the tenant branding and opens offline.

## Scope

- Service worker caching the app shell (HTML, JS, CSS, fonts); network-only for `/graphql`.
- Manifest link to the per-tenant `/manifest.webmanifest` (`branding/01`).
- Update flow: new version available → toast "Atualizar".
- Install prompt (Android/desktop) and iOS instructions; call `navigator.storage.persist()` after login.
- Online/offline detection in the shell (offline banner from the prototype).

## Acceptance criteria

- [ ] Lighthouse PWA installability passes on `aurora.localhost`.
- [ ] With the network off, a reload opens the app shell.

## Dependencies to confirm

- `vite-plugin-pwa` (Workbox), or a hand-written service worker.
