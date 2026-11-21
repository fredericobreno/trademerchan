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
import { refreshAccessToken, setAccessToken } from '@/lib/access-token';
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
    setState(data ? fromMe(data.me) : ANONYMOUS);
  }, [client]);

  const lose = useCallback(() => {
    setAccessToken(null);
    setState(ANONYMOUS);
    void client.clearStore();
  }, [client]);

  useEffect(() => {
    setSessionLostHandler(lose);
    // Restore the session from the refresh cookie.
    void (async () => {
      const token = await refreshAccessToken();
      if (!token) {
        setState(ANONYMOUS);
        return;
      }
      try {
        await reload();
      } catch {
        lose();
      }
    })();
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
    try {
      await client.mutate({ mutation: LogoutDocument });
    } finally {
      lose();
    }
  }, [client, lose]);

  const value = useMemo<Session>(
    () => ({ ...state, login, selectBranch, logout, reload }),
    [state, login, selectBranch, logout, reload],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
};
