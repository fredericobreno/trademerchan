import { createBrowserRouter, type RouteObject } from 'react-router';
import {
  authBareRoutes,
  authShellRoutes,
  RequireSession,
} from '@/features/auth';
import { branchesShellRoutes } from '@/features/branches';
import { brandingShellRoutes } from '@/features/branding';
import { catalogShellRoutes } from '@/features/catalog';
import { clientsShellRoutes } from '@/features/clients';
import { notificationsShellRoutes } from '@/features/notifications';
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
];

/** Screens outside the shell (login, pick list). */
const bareRoutes: RouteObject[] = [...authBareRoutes, ...platformBareRoutes];

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      ...bareRoutes,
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
