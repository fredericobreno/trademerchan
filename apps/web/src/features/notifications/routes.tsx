import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { NotificationsPage } from './pages/notifications-page';

export const notificationsShellRoutes: RouteObject[] = [
  {
    path: '/notificacoes',
    element: (
      <Guard policy={{ type: 'user' }}>
        <NotificationsPage />
      </Guard>
    ),
  },
];
