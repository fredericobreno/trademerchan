import { PubSub } from 'graphql-subscriptions';
import type { Role } from 'shared';

/**
 * In-memory PubSub: enough with one API instance. With more instances, swap
 * this for a Postgres LISTEN/NOTIFY engine behind the same interface.
 */
export const pubsub = new PubSub();

export const topics = {
  orders: (tenantId: string, branchId: string) =>
    `orders:${tenantId}:${branchId}`,
  notifications: (tenantId: string, userId: string) =>
    `notifications:${tenantId}:${userId}`,
};

/** Who is on the other side of a WebSocket, checked once on connect. */
export type WsAuth = {
  tenantId: string;
  userId: string;
  branchId: string | null;
  role: Role | null;
};

type SocketExtra = {
  request: { headers: Record<string, string | string[] | undefined> };
  socket: { close: (code: number, reason: string) => void };
  auth?: WsAuth;
};

/**
 * Filled by the auth feature (core never imports features): validates the
 * token and the tenant of the socket and returns who it is plus when the
 * token expires.
 */
export const realtimeAuth: {
  authenticate: (
    host: string | undefined,
    authorization: string | undefined,
  ) => Promise<{ auth: WsAuth; expiresAt: number } | null>;
} = {
  authenticate: async () => null,
};

/**
 * Close code when the access token expires. A private code (4000-4399): the
 * graphql-ws client treats 4401 (Unauthorized) as fatal and would never
 * reconnect, so real time would stop after 15 min.
 */
export const TOKEN_EXPIRED_CLOSE_CODE = 4000;

export const onConnect = async (ctx: {
  connectionParams?: Record<string, unknown>;
  extra: unknown;
}) => {
  const extra = ctx.extra as SocketExtra;
  const header = ctx.connectionParams?.authorization;
  const host = extra.request.headers.host;
  const result = await realtimeAuth.authenticate(
    typeof host === 'string' ? host : undefined,
    typeof header === 'string' ? header : undefined,
  );
  if (!result) return false;
  extra.auth = result.auth;
  // The access token lives 15 min: close then; the client reconnects with a
  // renewed token.
  const ms = Math.max(0, result.expiresAt - Date.now());
  setTimeout(
    () => extra.socket.close(TOKEN_EXPIRED_CLOSE_CODE, 'Token expired'),
    ms,
  ).unref();
  return true;
};

/** Reads the socket auth from the resolver context. */
export const wsAuthOf = (context: { ws?: WsAuth }) => context.ws ?? null;
