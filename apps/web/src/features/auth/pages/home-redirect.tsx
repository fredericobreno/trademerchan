import { Navigate } from 'react-router';
import { homeFor } from '@/app/layout/nav';
import { useSession } from '../session';

/** `/` → the home screen of the role and context. */
export const HomeRedirect = () => {
  const session = useSession();
  return <Navigate to={homeFor(session.role, session)} replace />;
};
