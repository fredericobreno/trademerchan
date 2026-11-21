import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { UsersPage } from './pages/users-page';

export const usersShellRoutes: RouteObject[] = [
  {
    path: '/empresa/usuarios',
    element: (
      <Guard policy={{ type: 'company' }}>
        <UsersPage />
      </Guard>
    ),
  },
  {
    path: '/usuarios',
    element: (
      <Guard policy={{ type: 'branch', min: 'BRANCH_ADMIN' }}>
        <UsersPage />
      </Guard>
    ),
  },
];
