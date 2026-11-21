import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { ClientDetailPage } from './pages/client-detail-page';
import { ClientsPage } from './pages/clients-page';

const anyRole = { type: 'branch', min: 'OPERATOR' } as const;

export const clientsShellRoutes: RouteObject[] = [
  {
    path: '/clientes',
    element: (
      <Guard policy={anyRole}>
        <ClientsPage />
      </Guard>
    ),
  },
  {
    path: '/clientes/:id',
    element: (
      <Guard policy={anyRole}>
        <ClientDetailPage />
      </Guard>
    ),
  },
];
