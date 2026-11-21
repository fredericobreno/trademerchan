import type { RouteObject } from 'react-router';
import { AccountPage } from './pages/account-page';
import { ForgotPasswordPage } from './pages/forgot-password-page';
import { HomeRedirect } from './pages/home-redirect';
import { LoginPage } from './pages/login-page';
import { SelectBranchPage } from './pages/select-branch-page';
import { SetPasswordPage } from './pages/set-password-page';

export const authBareRoutes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/selecionar-filial', element: <SelectBranchPage /> },
  { path: '/esqueci-senha', element: <ForgotPasswordPage /> },
  { path: '/definir-senha', element: <SetPasswordPage /> },
];

export const authShellRoutes: RouteObject[] = [
  { index: true, element: <HomeRedirect /> },
  { path: '/conta', element: <AccountPage /> },
];
