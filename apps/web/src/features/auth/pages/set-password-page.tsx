import { useMutation, useQuery } from '@apollo/client/react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { isStrongPassword } from 'shared';
import { PasswordTokenDocument, SetPasswordDocument } from 'shared/web';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/graphql-errors';
import { AuthLayout } from '../auth-layout';
import { PasswordRules } from '../components/password-rules';

const PROBLEM: Record<string, string> = {
  EXPIRED: 'Este link expirou ou foi substituído por um mais novo.',
  USED: 'Este link já foi usado.',
  INVALID: 'Este link é inválido.',
};

export const SetPasswordPage = () => {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { data, loading } = useQuery(PasswordTokenDocument, {
    variables: { token },
    skip: !token,
    fetchPolicy: 'network-only',
  });
  const [save, { loading: saving }] = useMutation(SetPasswordDocument);
  const status = token ? data?.passwordToken.status : 'INVALID';
  const firstAccess = data?.passwordToken.purpose === 'FIRST_ACCESS';
  const valid = isStrongPassword(password) && password === confirm;

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{firstAccess ? 'Definir senha' : 'Nova senha'}</CardTitle>
          <CardDescription>
            {firstAccess
              ? 'Bem-vindo! Crie sua senha para o primeiro acesso.'
              : 'Escolha uma senha nova.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Verificando o link…</p>
          ) : status && status !== 'VALID' ? (
            <Alert variant="destructive">
              <AlertTitle>Link indisponível</AlertTitle>
              <AlertDescription>
                {PROBLEM[status]} Peça um novo em "Esqueci a senha".
              </AlertDescription>
            </Alert>
          ) : (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="pw">Senha nova</FieldLabel>
                <Input
                  id="pw"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordRules value={password} />
              </Field>
              <Field>
                <FieldLabel htmlFor="pw2">Confirmar senha</FieldLabel>
                <Input
                  id="pw2"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </Field>
            </FieldGroup>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          {status === 'VALID' ? (
            <Button
              className="w-full"
              disabled={!valid || saving}
              onClick={async () => {
                try {
                  await save({ variables: { input: { token, password } } });
                  toast.success('Senha definida. Faça login.');
                  navigate('/login');
                } catch (err) {
                  toast.error(errorMessage(err));
                }
              }}
            >
              Salvar senha
            </Button>
          ) : (
            <Button asChild className="w-full">
              <Link to="/esqueci-senha">Pedir novo link</Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="w-full">
            <Link to="/login">Voltar ao login</Link>
          </Button>
        </CardFooter>
      </Card>
    </AuthLayout>
  );
};
