import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { ImportPage } from './pages/import-page';

export const importsShellRoutes: RouteObject[] = [
  {
    path: '/empresa/importacao',
    element: (
      <Guard policy={{ type: 'company' }}>
        <ImportPage />
      </Guard>
    ),
  },
];
