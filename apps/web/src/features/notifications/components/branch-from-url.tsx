import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useSession } from '@/features/auth';
import { errorMessage } from '@/lib/graphql-errors';

/**
 * A push opened from another branch arrives with `?branch=<id>`: switch to
 * that branch, then drop the parameter.
 */
export const BranchFromUrl = () => {
  const session = useSession();
  const [params, setParams] = useSearchParams();
  const target = params.get('branch');
  useEffect(() => {
    if (!target || session.status !== 'authenticated') return;
    const clear = () => {
      const next = new URLSearchParams(params);
      next.delete('branch');
      setParams(next, { replace: true });
    };
    if (target === session.branchId) {
      clear();
      return;
    }
    void session
      .selectBranch(target)
      .catch((err: unknown) => toast.error(errorMessage(err)))
      .finally(clear);
  }, [target, session, params, setParams]);
  return null;
};
