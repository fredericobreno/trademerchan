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
  toast.error(errorMessage(error));
});

const links: ApolloLink[] = [];

/** Lets features (auth, realtime) add links before the HTTP link. */
export const registerLink = (link: ApolloLink) => {
  links.push(link);
};

export const createApolloClient = () =>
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
