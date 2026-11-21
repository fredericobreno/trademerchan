/**
 * Access token kept in memory only. The refresh token is an httpOnly cookie
 * the browser sends to /graphql.
 */
let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;

export const getAccessToken = () => accessToken;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

const REFRESH = 'mutation RefreshSession { refreshSession { accessToken } }';

let lastRefreshFailedOffline = false;

/** True when the last refresh failed for lack of connection (not for auth). */
export const refreshFailedOffline = () => lastRefreshFailedOffline;

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers
 * share one request.
 */
export const refreshAccessToken = () => {
  refreshing ??= (async () => {
    lastRefreshFailedOffline = false;
    try {
      const res = await fetch('/graphql', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          query: REFRESH,
          operationName: 'RefreshSession',
        }),
      });
      const body = (await res.json()) as {
        data?: { refreshSession?: { accessToken: string } };
      };
      accessToken = body.data?.refreshSession?.accessToken ?? null;
      return accessToken;
    } catch {
      // Network error: the session may still be valid (offline use).
      lastRefreshFailedOffline = true;
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
};
