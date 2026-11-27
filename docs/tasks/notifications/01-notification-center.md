# notifications/01 · Notification center

- **Depends on:** branches/02, auth/03
- **Prototype:** `apps/prototype/src/pages/notifications.tsx`, `apps/prototype/src/layout/app-shell.tsx` (`NotificationBell`), `apps/prototype/src/mock/store.tsx` (`notify`)
- **Rules:** [business-rules.md › Pedidos › Notificações](../../business-rules.md#notificações), [technical.md › Notificações](../../technical.md#notificações)

## Goal

Every notification is stored and shown in the app. Push (`notifications/02`) and real time (`notifications/03`) are delivery channels added later.

## Scope

- **`notifications.prisma`:** `Notification` (`userId`, `branchId`, `type`, `title`, `body`, `link`, `readAt`, created at).
- **`NotificationsService`** (exported): `notifyUsers(userIds, payload)` and `notifyBranchRoles(branchId, roles, payload)`, inserting in the request transaction and queuing delivery channels after commit. Types: `ORDER_CREATED`, `ORDER_STATUS_CHANGED`, `STOCK_BELOW_MINIMUM`, `SYNC_ACTION_REJECTED`.
- **API:** `notifications` (paginated, all branches of the user), `unreadNotificationsCount`, `markNotificationRead(id)`, `markAllNotificationsRead`.
- **Web `features/notifications`:** bell with unread count in the shell, notifications page. Opening a notification of another branch switches branch (`selectBranch`) before navigating.

## Acceptance criteria

- [ ] Integration test: a user sees notifications of all their branches and only their own.
- [ ] E2E: opening a notification from another branch switches the branch and opens the target page.

## Dependencies to confirm

- None.
