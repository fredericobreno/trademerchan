import { createContext, type ReactNode, useContext } from 'react';
import type { Role } from 'shared';

export type SessionBranch = { id: string; name: string; active: boolean };

export type SessionTenant = {
  id: string;
  subdomain: string;
  appName: string;
};

export type Session = {
  status: 'loading' | 'anonymous' | 'authenticated';
  /** True on the `admin.` platform portal. */
  platform: boolean;
  me: { id: string; name: string; email: string } | null;
  tenant: SessionTenant | null;
  /** null = company context (ADMIN) or platform portal. */
  branchId: string | null;
  role: Role | null;
  isAdmin: boolean;
  branches: SessionBranch[];
  selectBranch: (branchId: string | null) => Promise<void>;
  logout: () => Promise<void>;
};

const noop = async () => {};

export const anonymousSession: Session = {
  status: 'anonymous',
  platform: false,
  me: null,
  tenant: null,
  branchId: null,
  role: null,
  isAdmin: false,
  branches: [],
  selectBranch: noop,
  logout: noop,
};

export const SessionContext = createContext<Session>(anonymousSession);

export const useSession = () => useContext(SessionContext);

export const SessionProvider = ({ children }: { children: ReactNode }) => (
  <SessionContext.Provider value={anonymousSession}>
    {children}
  </SessionContext.Provider>
);
