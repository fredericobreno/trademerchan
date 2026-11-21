import { ApolloProvider } from '@apollo/client/react';
import { ThemeProvider } from 'next-themes';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { authLink, SessionProvider } from '@/features/auth';
import { BrandingProvider } from '@/features/branding';
import { createApolloClient } from '@/lib/apollo';
import { router } from './router';

export const App = () => {
  const [client] = useState(() => createApolloClient([authLink]));
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <ApolloProvider client={client}>
        <TooltipProvider>
          <BrandingProvider>
            <SessionProvider>
              <RouterProvider router={router} />
            </SessionProvider>
          </BrandingProvider>
        </TooltipProvider>
      </ApolloProvider>
    </ThemeProvider>
  );
};
