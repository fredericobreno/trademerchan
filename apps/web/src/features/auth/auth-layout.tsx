import type { ReactNode } from 'react';
import { TenantLogo } from '@/app/layout/tenant-logo';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useBranding } from '@/features/branding';
import { currentSubdomain, isPlatformPortal } from '@/lib/host';

/** Centered card layout of the screens before login, with the tenant brand. */
export const AuthLayout = ({ children }: { children: ReactNode }) => {
  const branding = useBranding();
  const appName = isPlatformPortal()
    ? 'Plataforma'
    : (branding?.appName ?? currentSubdomain() ?? '');
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <div className="flex items-center gap-2">
        <TenantLogo
          name={appName || 'P'}
          logoUrl={branding?.logoUrl}
          className="size-9"
        />
        <span className="text-lg font-semibold">{appName}</span>
      </div>
      <div className="w-full max-w-sm">
        {branding?.suspended ? (
          <Alert variant="destructive">
            <AlertTitle>Empresa suspensa</AlertTitle>
            <AlertDescription>
              O acesso a esta empresa está suspenso. Fale com o suporte.
            </AlertDescription>
          </Alert>
        ) : (
          children
        )}
      </div>
      <p className="text-xs text-muted-foreground">{window.location.host}</p>
    </div>
  );
};
