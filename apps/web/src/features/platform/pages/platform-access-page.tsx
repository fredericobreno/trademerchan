import { useMutation } from '@apollo/client/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ExchangeAccessCodeDocument } from 'shared/web';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth';
import { AuthLayout } from '@/features/auth/auth-layout';
import { setAccessToken } from '@/lib/access-token';
import { errorMessage } from '@/lib/graphql-errors';

/** Landing of the "open tenant" link: trades the code for a session. */
export const PlatformAccessPage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const session = useSession();
  const [exchange] = useMutation(ExchangeAccessCodeDocument);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get('code') ?? '';
    void (async () => {
      try {
        const res = await exchange({ variables: { code } });
        setAccessToken(res.data?.exchangeAccessCode.accessToken ?? null);
        await session.reload();
        navigate('/', { replace: true });
      } catch (err) {
        setError(errorMessage(err));
      }
    })();
  }, [exchange, navigate, params, session]);

  return (
    <AuthLayout>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível abrir a empresa</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
          <Button asChild variant="outline" className="mt-3">
            <Link to="/login">Ir para o login</Link>
          </Button>
        </Alert>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Entrando…</p>
      )}
    </AuthLayout>
  );
};
