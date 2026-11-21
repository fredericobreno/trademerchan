import type { RouteObject } from 'react-router';
import { HomeRedirect } from './pages/home-redirect';
import { LoginPage } from './pages/login-page';
import { SelectBranchPage } from './pages/select-branch-page';

export const authBareRoutes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/selecionar-filial', element: <SelectBranchPage /> },
];

export const authShellRoutes: RouteObject[] = [
  { index: true, element: <HomeRedirect /> },
];
