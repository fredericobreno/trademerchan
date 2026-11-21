import { Outlet } from 'react-router';
import { Toaster } from '@/components/ui/sonner';

export const RootLayout = () => (
  <>
    <Outlet />
    <Toaster richColors position="top-center" />
  </>
);
