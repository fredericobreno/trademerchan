import * as Sentry from '@sentry/react';
import { currentSubdomain } from './host';

/**
 * Error tracking (GlitchTip, Sentry protocol). Off without VITE_SENTRY_DSN.
 * Only errors go out: no tracing, no session replay, no user data; the tenant
 * subdomain is the only tag.
 */
export const initErrorReporting = () => {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_RELEASE as string | undefined,
    tracesSampleRate: 0,
  });
  Sentry.setTag('tenant', currentSubdomain() ?? 'none');
};

export const ErrorBoundary = Sentry.ErrorBoundary;
