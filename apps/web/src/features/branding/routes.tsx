import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { WhiteLabelPage } from './pages/white-label-page';

export const brandingShellRoutes: RouteObject[] = [
  {
    path: '/empresa/white-label',
    element: (
      <Guard policy={{ type: 'company' }}>
        <WhiteLabelPage />
      </Guard>
    ),
  },
];
