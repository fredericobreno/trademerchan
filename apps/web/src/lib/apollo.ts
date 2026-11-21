import {
  ApolloClient,
  ApolloLink,
  HttpLink,
  InMemoryCache,
} from '@apollo/client';
import { ErrorLink } from '@apollo/client/link/error';
import { toast } from 'sonner';
import { errorCode, errorMessage } from './graphql-errors';

/** Codes the screens handle themselves (forms, session). */
const SILENT = new Set(['VALIDATION_FAILED', 'UNAUTHENTICATED', 'CONFLICT']);

const errorLink = new ErrorLink(({ error }) => {
  if (SILENT.has(errorCode(error))) return;
  // Offline, failed requests are expected; the offline banner says so.
  if (!navigator.onLine) return;
  toast.error(errorMessage(error));
});

/** `links` run between the error link and the HTTP link (auth, realtime). */
export const createApolloClient = (links: ApolloLink[] = []) =>
  new ApolloClient({
    link: ApolloLink.from([
      errorLink,
      ...links,
      new HttpLink({ uri: '/graphql', credentials: 'same-origin' }),
    ]),
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: { fetchPolicy: 'cache-and-network' },
    },
  });
