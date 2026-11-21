import { createBrowserRouter, type RouteObject } from 'react-router';
import { auditShellRoutes } from '@/features/audit';
import {
  authBareRoutes,
  authShellRoutes,
  RequireSession,
} from '@/features/auth';
import { branchesShellRoutes } from '@/features/branches';
import { brandingShellRoutes } from '@/features/branding';
import { catalogShellRoutes } from '@/features/catalog';
import { clientsShellRoutes } from '@/features/clients';
import { importsShellRoutes } from '@/features/imports';
import { notificationsShellRoutes } from '@/features/notifications';
import { ordersBareRoutes, ordersShellRoutes } from '@/features/orders';
import { platformBareRoutes, platformShellRoutes } from '@/features/platform';
import { stockShellRoutes } from '@/features/stock';
import { usersShellRoutes } from '@/features/users';
import { AppShell } from './layout/app-shell';
import { NotFoundPage } from './pages';
import { RootLayout } from './root-layout';

/** Screens inside the shell, one list per feature. */
const shellRoutes: RouteObject[] = [
  ...authShellRoutes,
  ...platformShellRoutes,
  ...brandingShellRoutes,
  ...branchesShellRoutes,
  ...usersShellRoutes,
  ...notificationsShellRoutes,
  ...catalogShellRoutes,
  ...clientsShellRoutes,
  ...stockShellRoutes,
  ...ordersShellRoutes,
  ...importsShellRoutes,
  ...auditShellRoutes,
];

/** Screens outside the shell (login, pick list). */
const bareRoutes: RouteObject[] = [...authBareRoutes, ...platformBareRoutes];

/** Bare screens that still need a session (pick list). */
const sessionBareRoutes: RouteObject[] = [...ordersBareRoutes];

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      ...bareRoutes,
      ...sessionBareRoutes.map((route) => ({
        ...route,
        element: <RequireSession>{route.element}</RequireSession>,
      })),
      {
        element: (
          <RequireSession>
            <AppShell />
          </RequireSession>
        ),
        children: [...shellRoutes, { path: '*', element: <NotFoundPage /> }],
      },
    ],
  },
]);
