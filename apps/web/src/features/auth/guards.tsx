import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { type Role, roleAtLeast } from 'shared';
import { ForbiddenPage } from '@/app/pages';
import { useSession } from './session';

export type RoutePolicy =
  | { type: 'platform' }
  | { type: 'company' }
  | { type: 'branch'; min: Role }
  | { type: 'user' };

export const allowed = (
  session: ReturnType<typeof useSession>,
  policy: RoutePolicy,
) => {
  if (policy.type === 'platform') return session.platform;
  if (session.platform) return false;
  if (policy.type === 'company')
    return session.branchId === null && session.isAdmin;
  if (policy.type === 'branch')
    return (
      session.branchId !== null &&
      session.role !== null &&
      roleAtLeast(session.role, policy.min)
    );
  return true;
};

const Loading = () => (
  <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
    Carregando…
  </div>
);

/** Sends visitors to the login page and users without a branch to the picker. */
export const RequireSession = ({ children }: { children: ReactNode }) => {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'loading') return <Loading />;
  if (session.status === 'anonymous')
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  const needsBranch =
    !session.platform &&
    !session.isAdmin &&
    session.branchId === null &&
    location.pathname !== '/conta';
  if (needsBranch) return <Navigate to="/selecionar-filial" replace />;
  return children;
};

/** Shows the 403 page when the role or context does not allow the screen. */
export const Guard = ({
  policy,
  children,
}: {
  policy: RoutePolicy;
  children: ReactNode;
}) => {
  const session = useSession();
  return allowed(session, policy) ? children : <ForbiddenPage />;
};
