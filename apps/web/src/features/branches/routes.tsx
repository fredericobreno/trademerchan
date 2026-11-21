import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { BranchesPage } from './pages/branches-page';
import { GroupsPage } from './pages/groups-page';

const company = { type: 'company' } as const;

export const branchesShellRoutes: RouteObject[] = [
  {
    path: '/empresa/filiais',
    element: (
      <Guard policy={company}>
        <BranchesPage />
      </Guard>
    ),
  },
  {
    path: '/empresa/grupos',
    element: (
      <Guard policy={company}>
        <GroupsPage />
      </Guard>
    ),
  },
];
