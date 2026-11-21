import { ApolloProvider } from '@apollo/client/react';
import { ThemeProvider } from 'next-themes';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { authLink, SessionProvider } from '@/features/auth';
import { BrandingProvider } from '@/features/branding';
import { SyncProvider } from '@/features/sync';
import { createApolloClient } from '@/lib/apollo';
import { ErrorBoundary } from '@/lib/error-reporting';
import { router } from './router';

export const App = () => {
  const [client] = useState(() => createApolloClient([authLink]));
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <ApolloProvider client={client}>
        <TooltipProvider>
          <BrandingProvider>
            <SessionProvider>
              <SyncProvider>
                <ErrorBoundary
                  fallback={
                    <div className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
                      <p className="font-medium">Algo deu errado.</p>
                      <button
                        type="button"
                        className="text-sm text-primary underline"
                        onClick={() => window.location.reload()}
                      >
                        Recarregar o app
                      </button>
                    </div>
                  }
                >
                  <RouterProvider router={router} />
                </ErrorBoundary>
              </SyncProvider>
            </SessionProvider>
          </BrandingProvider>
        </TooltipProvider>
      </ApolloProvider>
    </ThemeProvider>
  );
};
