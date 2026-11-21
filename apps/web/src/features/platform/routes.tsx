import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { PlatformAccessPage } from './pages/platform-access-page';
import { TenantDetailPage } from './pages/tenant-detail-page';
import { TenantsPage } from './pages/tenants-page';

const platform = { type: 'platform' } as const;

export const platformBareRoutes: RouteObject[] = [
  { path: '/acesso-plataforma', element: <PlatformAccessPage /> },
];

export const platformShellRoutes: RouteObject[] = [
  {
    path: '/plataforma/empresas',
    element: (
      <Guard policy={platform}>
        <TenantsPage />
      </Guard>
    ),
  },
  {
    path: '/plataforma/empresas/:id',
    element: (
      <Guard policy={platform}>
        <TenantDetailPage />
      </Guard>
    ),
  },
];
