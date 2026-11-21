import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from './layout/app-shell';
import { NotFoundPage } from './pages';
import { RootLayout } from './root-layout';

/** Screens inside the shell, one list per feature. */
const shellRoutes: RouteObject[] = [];

/** Screens outside the shell (login, pick list). */
const bareRoutes: RouteObject[] = [];

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      ...bareRoutes,
      {
        element: <AppShell />,
        children: [...shellRoutes, { path: '*', element: <NotFoundPage /> }],
      },
    ],
  },
]);
