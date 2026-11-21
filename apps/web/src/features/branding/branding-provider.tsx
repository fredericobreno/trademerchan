import { useQuery } from '@apollo/client/react';
import { createContext, type ReactNode, useContext, useEffect } from 'react';
import { TenantBrandingDocument, type TenantBrandingQuery } from 'shared/web';
import { brandCss } from '@/lib/color';

export type Branding = TenantBrandingQuery['tenantBranding'];

const BrandingContext = createContext<Branding | null>(null);

export const useBranding = () => useContext(BrandingContext);

const setLink = (rel: string, href: string) => {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
};

/** Loads the tenant white-label and applies it at runtime. */
export const BrandingProvider = ({ children }: { children: ReactNode }) => {
  const { data } = useQuery(TenantBrandingDocument, {
    fetchPolicy: 'cache-and-network',
  });
  const branding = data?.tenantBranding ?? null;

  useEffect(() => {
    if (!branding) return;
    let style = document.getElementById('tenant-theme');
    if (!style) {
      style = document.createElement('style');
      style.id = 'tenant-theme';
      document.head.appendChild(style);
    }
    style.textContent = brandCss(
      branding.primaryColor,
      branding.secondaryColor,
    );
    document.title = branding.appName;
    setLink('icon', branding.faviconUrl ?? '/favicon.svg');
    setLink('manifest', '/manifest.webmanifest');
    setLink(
      'apple-touch-icon',
      branding.pwaIconUrl ?? branding.logoUrl ?? '/favicon.svg',
    );
  }, [branding]);

  return (
    <BrandingContext.Provider value={branding}>
      {children}
    </BrandingContext.Provider>
  );
};
