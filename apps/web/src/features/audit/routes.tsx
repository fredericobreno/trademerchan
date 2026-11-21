import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { AuditPage } from './pages/audit-page';

export const auditShellRoutes: RouteObject[] = [
  {
    path: '/empresa/auditoria',
    element: (
      <Guard policy={{ type: 'company' }}>
        <AuditPage />
      </Guard>
    ),
  },
];
