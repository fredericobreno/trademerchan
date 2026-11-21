import { ApolloLink } from '@apollo/client';
import { from, mergeMap, of } from 'rxjs';
import { getAccessToken, refreshAccessToken } from '@/lib/access-token';

const NO_RETRY = new Set(['Login', 'Logout', 'RefreshSession']);

let onSessionLost: () => void = () => {};

/** Called when the session cannot be renewed (expired or revoked). */
export const setSessionLostHandler = (handler: () => void) => {
  onSessionLost = handler;
};

const withToken = (operation: ApolloLink.Operation) => {
  const token = getAccessToken();
  operation.setContext(
    ({ headers = {} }: { headers?: Record<string, string> }) => ({
      headers: token
        ? { ...headers, authorization: `Bearer ${token}` }
        : headers,
    }),
  );
};

const isUnauthenticated = (result: ApolloLink.Result) =>
  result.errors?.some((e) => e.extensions?.code === 'UNAUTHENTICATED') ?? false;

/** Adds the access token and, once, renews it and retries on UNAUTHENTICATED. */
export const authLink = new ApolloLink((operation, forward) => {
  withToken(operation);
  if (NO_RETRY.has(operation.operationName ?? '')) return forward(operation);
  return forward(operation).pipe(
    mergeMap((result) => {
      if (!isUnauthenticated(result)) return of(result);
      return from(refreshAccessToken()).pipe(
        mergeMap((token) => {
          if (!token) {
            onSessionLost();
            return of(result);
          }
          withToken(operation);
          return forward(operation);
        }),
      );
    }),
  );
});
