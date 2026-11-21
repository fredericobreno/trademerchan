import type { RouteObject } from 'react-router';
import { Guard } from '@/features/auth';
import { BelowMinimumPage } from './pages/below-minimum-page';
import { ReasonsPage } from './pages/reasons-page';
import { StockHistoryPage } from './pages/stock-history-page';
import { StockPage } from './pages/stock-page';
import { TransfersPage } from './pages/transfers-page';

const backOffice = { type: 'branch', min: 'BACK_OFFICE' } as const;
const company = { type: 'company' } as const;

export const stockShellRoutes: RouteObject[] = [
  {
    path: '/estoque',
    element: (
      <Guard policy={backOffice}>
        <StockPage />
      </Guard>
    ),
  },
  {
    path: '/estoque/abaixo-do-minimo',
    element: (
      <Guard policy={backOffice}>
        <BelowMinimumPage />
      </Guard>
    ),
  },
  {
    path: '/estoque/:productId',
    element: (
      <Guard policy={backOffice}>
        <StockHistoryPage />
      </Guard>
    ),
  },
  {
    path: '/empresa/motivos',
    element: (
      <Guard policy={company}>
        <ReasonsPage />
      </Guard>
    ),
  },
  {
    path: '/empresa/transferencias',
    element: (
      <Guard policy={company}>
        <TransfersPage />
      </Guard>
    ),
  },
];
