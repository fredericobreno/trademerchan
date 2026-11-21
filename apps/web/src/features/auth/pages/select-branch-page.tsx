import { StoreIcon } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { homeFor } from '@/app/layout/nav';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { errorMessage } from '@/lib/graphql-errors';
import { AuthLayout } from '../auth-layout';
import { useSession } from '../session';

export const SelectBranchPage = () => {
  const session = useSession();
  const navigate = useNavigate();
  if (session.status === 'loading') return null;
  if (session.status === 'anonymous') return <Navigate to="/login" replace />;

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Escolha a filial</CardTitle>
          <CardDescription>
            Olá, {session.me?.name.split(' ')[0]}. Você está em mais de uma
            filial. Dá para trocar depois pelo menu.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {session.branches.map((b) => (
            <button
              type="button"
              key={b.id}
              onClick={async () => {
                try {
                  await session.selectBranch(b.id);
                  navigate(homeFor(null, { platform: false, branchId: b.id }));
                } catch (err) {
                  toast.error(errorMessage(err));
                }
              }}
              className="flex items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted"
            >
              <StoreIcon className="size-5 text-muted-foreground" />
              <span className="font-medium">{b.name}</span>
            </button>
          ))}
        </CardContent>
      </Card>
    </AuthLayout>
  );
};
