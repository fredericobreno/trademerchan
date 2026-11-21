import * as Sentry from '@sentry/node';

let enabled = false;

/**
 * Error tracking (GlitchTip speaks the Sentry protocol). Off when SENTRY_DSN
 * is empty, e.g. in local development.
 */
export const initErrorReporting = (options: {
  dsn?: string;
  environment: string;
  release?: string;
}) => {
  if (!options.dsn) return;
  Sentry.init({
    dsn: options.dsn,
    environment: options.environment,
    release: options.release,
    tracesSampleRate: 0,
  });
  enabled = true;
};

/** Sends an unexpected error with non-personal tags (tenant subdomain). */
export const reportError = (
  error: unknown,
  tags: Record<string, string> = {},
) => {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    for (const [key, value] of Object.entries(tags)) scope.setTag(key, value);
    Sentry.captureException(error);
  });
};
