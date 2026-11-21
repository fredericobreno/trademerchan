import { useApolloClient } from '@apollo/client/react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Role } from 'shared';
import {
  LoginDocument,
  LogoutDocument,
  MeDocument,
  type MeQuery,
  SelectBranchDocument,
} from 'shared/web';
import {
  refreshAccessToken,
  refreshFailedOffline,
  setAccessToken,
} from '@/lib/access-token';
import { isPlatformPortal } from '@/lib/host';
import { setSessionLostHandler } from './auth-link';

export type SessionBranch = { id: string; name: string; active: boolean };

export type SessionTenant = { id: string; subdomain: string; appName: string };

export type Session = {
  status: 'loading' | 'anonymous' | 'authenticated';
  /** True on the `admin.` platform portal. */
  platform: boolean;
  me: { id: string; name: string; email: string } | null;
  tenant: SessionTenant | null;
  /** null = company context (ADMIN) or no branch picked yet. */
  branchId: string | null;
  role: Role | null;
  isAdmin: boolean;
  branches: SessionBranch[];
  login: (email: string, password: string) => Promise<void>;
  selectBranch: (branchId: string | null) => Promise<void>;
  logout: () => Promise<void>;
  /** Reloads `me` (after an access token change). */
  reload: () => Promise<void>;
};

type State = Pick<
  Session,
  'status' | 'me' | 'tenant' | 'branchId' | 'role' | 'isAdmin' | 'branches'
> & { platform: boolean };

/**
 * Last known session, kept on the device so the OPERATOR can open the app
 * offline while the refresh token is still valid.
 */
const CACHE_KEY = `session:${window.location.host}`;

const saveCache = (state: State | null) => {
  try {
    if (state) localStorage.setItem(CACHE_KEY, JSON.stringify(state));
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    // Storage unavailable (private mode): offline start is not possible.
  }
};

const readCache = (): State | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as State) : null;
  } catch {
    return null;
  }
};

const ANONYMOUS: State = {
  status: 'anonymous',
  platform: isPlatformPortal(),
  me: null,
  tenant: null,
  branchId: null,
  role: null,
  isAdmin: false,
  branches: [],
};

const noop = async () => {};

export const SessionContext = createContext<Session>({
  ...ANONYMOUS,
  login: noop,
  selectBranch: noop,
  logout: noop,
  reload: noop,
});

export const useSession = () => useContext(SessionContext);

/** Checks before logging out (e.g. offline actions not sent); false aborts. */
export const logoutGuards: Array<(userId: string) => Promise<boolean>> = [];

/** Work done once logout is confirmed, before the session ends (e.g. push). */
export const logoutHooks: Array<() => Promise<unknown>> = [];

const fromMe = (me: MeQuery['me']): State => ({
  status: 'authenticated',
  platform: me.platform,
  me: { id: me.id, name: me.name, email: me.email },
  tenant: me.tenant,
  branchId: me.branchId ?? null,
  role: (me.role as Role | null) ?? null,
  isAdmin: me.isAdmin,
  branches: me.branches,
});

export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const client = useApolloClient();
  const [state, setState] = useState<State>({
    ...ANONYMOUS,
    status: 'loading',
  });

  const reload = useCallback(async () => {
    const { data } = await client.query({
      query: MeDocument,
      fetchPolicy: 'network-only',
    });
    const next = data ? fromMe(data.me) : ANONYMOUS;
    saveCache(data ? next : null);
    setState(next);
  }, [client]);

  const lose = useCallback(() => {
    setAccessToken(null);
    saveCache(null);
    setState(ANONYMOUS);
    void client.clearStore();
  }, [client]);

  useEffect(() => {
    setSessionLostHandler(lose);
    // Restore the session from the refresh cookie.
    const restore = async () => {
      const token = await refreshAccessToken();
      if (!token) {
        // Offline: keep working with the last known session.
        const cached = refreshFailedOffline() ? readCache() : null;
        if (cached) {
          setState(cached);
          return;
        }
        // No session: do not clear the cache (public queries like branding).
        saveCache(null);
        setState(ANONYMOUS);
        return;
      }
      try {
        await reload();
      } catch {
        if (!navigator.onLine && readCache()) return;
        lose();
      }
    };
    void restore();
    // Back online: renew the token of a session started offline.
    window.addEventListener('online', restore);
    return () => window.removeEventListener('online', restore);
  }, [reload, lose]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await client.mutate({
        mutation: LoginDocument,
        variables: { input: { email, password } },
      });
      setAccessToken(data?.login.accessToken ?? null);
      await reload();
    },
    [client, reload],
  );

  const selectBranch = useCallback(
    async (branchId: string | null) => {
      if (!navigator.onLine)
        throw new Error('A troca de filial exige conexão.');
      const { data } = await client.mutate({
        mutation: SelectBranchDocument,
        variables: { branchId },
      });
      setAccessToken(data?.selectBranch.accessToken ?? null);
      // Cached lists belong to the previous branch.
      await client.clearStore();
      await reload();
    },
    [client, reload],
  );

  const logout = useCallback(async () => {
    const userId = state.me?.id;
    if (userId) {
      for (const guard of logoutGuards) {
        if (!(await guard(userId))) throw new Error('Saída cancelada.');
      }
    }
    for (const hook of logoutHooks) {
      try {
        await hook();
      } catch (error) {
        console.error('Logout hook failed', error);
      }
    }
    try {
      await client.mutate({ mutation: LogoutDocument });
    } finally {
      lose();
    }
  }, [client, lose, state.me?.id]);

  const value = useMemo<Session>(
    () => ({ ...state, login, selectBranch, logout, reload }),
    [state, login, selectBranch, logout, reload],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
};
