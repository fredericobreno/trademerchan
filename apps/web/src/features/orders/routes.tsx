import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { OrderDetailPage } from './pages/order-detail-page';
import { OrderFormPage } from './pages/order-form-page';
import { OrdersPage } from './pages/orders-page';
import { PickListPage } from './pages/pick-list-page';

const anyRole = { type: 'branch', min: 'OPERATOR' } as const;

export const ordersShellRoutes: RouteObject[] = [
  {
    path: '/pedidos',
    element: (
      <Guard policy={anyRole}>
        <OrdersPage />
      </Guard>
    ),
  },
  {
    path: '/pedidos/novo',
    element: (
      <Guard policy={anyRole}>
        <OrderFormPage />
      </Guard>
    ),
  },
  {
    path: '/pedidos/:id',
    element: (
      <Guard policy={anyRole}>
        <OrderDetailPage />
      </Guard>
    ),
  },
  {
    path: '/pedidos/:id/editar',
    element: (
      <Guard policy={anyRole}>
        <OrderFormPage />
      </Guard>
    ),
  },
];

export const ordersBareRoutes: RouteObject[] = [
  {
    path: '/pedidos/:id/separacao',
    element: (
      <Guard policy={{ type: 'branch', min: 'BACK_OFFICE' }}>
        <PickListPage />
      </Guard>
    ),
  },
];
