import {
  ApolloClient,
  ApolloLink,
  HttpLink,
  InMemoryCache,
} from '@apollo/client';
import { ErrorLink } from '@apollo/client/link/error';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';
import { toast } from 'sonner';
import { getFreshAccessToken } from './access-token';
import { errorCode, errorMessage } from './graphql-errors';

/** Codes the screens handle themselves (forms, session). */
const SILENT = new Set(['VALIDATION_FAILED', 'UNAUTHENTICATED', 'CONFLICT']);

const errorLink = new ErrorLink(({ error }) => {
  if (SILENT.has(errorCode(error))) return;
  // Offline, failed requests are expected; the offline banner says so.
  if (!navigator.onLine) return;
  toast.error(errorMessage(error));
});

/**
 * Subscriptions over graphql-ws on the same origin. The server closes the
 * socket when the access token expires; it reconnects with a renewed one.
 */
const wsLink = new GraphQLWsLink(
  createClient({
    url: `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/graphql`,
    lazy: true,
    retryAttempts: Number.POSITIVE_INFINITY,
    shouldRetry: () => true,
    connectionParams: async () => {
      const token = await getFreshAccessToken();
      return token ? { authorization: `Bearer ${token}` } : {};
    },
  }),
);

const isSubscription = ({ query }: ApolloLink.Operation) => {
  const def = getMainDefinition(query);
  return def.kind === 'OperationDefinition' && def.operation === 'subscription';
};

/** `links` run between the error link and the HTTP link (auth). */
export const createApolloClient = (links: ApolloLink[] = []) =>
  new ApolloClient({
    link: ApolloLink.from([
      errorLink,
      ApolloLink.split(
        isSubscription,
        wsLink,
        ApolloLink.from([
          ...links,
          new HttpLink({ uri: '/graphql', credentials: 'same-origin' }),
        ]),
      ),
    ]),
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: { fetchPolicy: 'cache-and-network' },
    },
  });
