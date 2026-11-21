import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { BrandsPage } from './pages/brands-page';
import { ProductsPage } from './pages/products-page';

const company = { type: 'company' } as const;
const branchAdmin = { type: 'branch', min: 'BRANCH_ADMIN' } as const;

export const catalogShellRoutes: RouteObject[] = [
  {
    path: '/empresa/produtos',
    element: (
      <Guard policy={company}>
        <ProductsPage />
      </Guard>
    ),
  },
  {
    path: '/empresa/marcas',
    element: (
      <Guard policy={company}>
        <BrandsPage />
      </Guard>
    ),
  },
  {
    path: '/produtos',
    element: (
      <Guard policy={branchAdmin}>
        <ProductsPage />
      </Guard>
    ),
  },
  {
    path: '/marcas',
    element: (
      <Guard policy={branchAdmin}>
        <BrandsPage />
      </Guard>
    ),
  },
];
