# notifications/02 · Web push

- **Depends on:** notifications/01, sync/01
- **Rules:** [technical.md › Notificações](../../technical.md#notificações)

## Goal

Notifications also arrive as Web Push (VAPID), without a third-party provider.

## Scope

- **API `core/push`:** `web-push` with VAPID keys from env; `PushSubscription` table (`userId`, endpoint, keys, user agent); send after commit to every subscription of the target users; remove subscriptions that answer 404/410; other failures are logged and dropped (no retry).
- **API:** `subscribePush(subscription)`, `unsubscribePush(endpoint)`. Logout removes the device subscription.
- **Web:** permission prompt at a sensible moment (not on first load); push handler in the service worker shows the notification and, on click, opens the app on the target link (switching branch when needed). iOS: explain that push needs the PWA installed (16.4+).
- Script to generate VAPID keys; document the env vars in `.env.example`.

## Acceptance criteria

- [ ] Integration test with a mocked `web-push`: sent only after commit; 410 removes the subscription.
- [ ] Manual test on Chrome desktop and Android, and on iOS with the PWA installed.

## Dependencies to confirm

- `web-push`.
