import type { ReactNode } from 'react';
import { shellSlots } from '@/app/layout/shell-slots';
import { TenantLogo } from '@/app/layout/tenant-logo';
import { currentSubdomain, isPlatformPortal } from '@/lib/host';

/** Centered card layout of the screens before login, with the tenant brand. */
export const AuthLayout = ({ children }: { children: ReactNode }) => {
  const appName = isPlatformPortal()
    ? 'Plataforma'
    : (shellSlots.appName?.() ?? currentSubdomain() ?? '');
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <div className="flex items-center gap-2">
        <TenantLogo
          name={appName || 'P'}
          logoUrl={shellSlots.logoUrl?.()}
          className="size-9"
        />
        <span className="text-lg font-semibold">{appName}</span>
      </div>
      <div className="w-full max-w-sm">{children}</div>
      <p className="text-xs text-muted-foreground">{window.location.host}</p>
    </div>
  );
};
