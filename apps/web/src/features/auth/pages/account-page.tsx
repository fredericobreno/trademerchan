import { useMutation } from '@apollo/client/react';
import { useState } from 'react';
import { isStrongPassword } from 'shared';
import { ChangePasswordDocument } from 'shared/web';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { fieldErrors } from '@/lib/graphql-errors';
import { PasswordRules } from '../components/password-rules';
import { useSession } from '../session';

export const AccountPage = () => {
  const { me } = useSession();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [change, { loading }] = useMutation(ChangePasswordDocument);
  const valid = current.length > 0 && isStrongPassword(password);

  return (
    <>
      <PageHeader
        title="Minha conta"
        description="Você pode trocar sua senha. Nome, e-mail e CPF são alterados por quem administra seu usuário."
      />
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Dados</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">Nome</FieldLabel>
                <Input
                  id="name"
                  value={me?.name ?? ''}
                  readOnly
                  className="bg-muted"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="mail">E-mail</FieldLabel>
                <Input
                  id="mail"
                  value={me?.email ?? ''}
                  readOnly
                  className="bg-muted"
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Trocar senha</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="cur">Senha atual</FieldLabel>
                <Input
                  id="cur"
                  type="password"
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
                {error ? <FieldError>{error}</FieldError> : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="new">Senha nova</FieldLabel>
                <Input
                  id="new"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordRules value={password} />
              </Field>
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Button
              disabled={!valid || loading}
              onClick={async () => {
                setError(undefined);
                try {
                  await change({
                    variables: {
                      input: {
                        currentPassword: current,
                        newPassword: password,
                      },
                    },
                  });
                  toast.success('Senha alterada.');
                  setCurrent('');
                  setPassword('');
                } catch (err) {
                  setError(fieldErrors(err).currentPassword);
                }
              }}
            >
              Salvar nova senha
            </Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
};
