import { useMutation } from '@apollo/client/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { RequestPasswordResetDocument } from 'shared/web';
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
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { AuthLayout } from '../auth-layout';

export const ForgotPasswordPage = () => {
  const [sent, setSent] = useState(false);
  const [request, { loading }] = useMutation(RequestPasswordResetDocument);

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>Recuperar senha</CardTitle>
          <CardDescription>
            Enviaremos um link para definir uma senha nova. O link vale 1 hora e
            pode ser usado uma vez.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <Alert>
              <AlertTitle>Confira seu e-mail</AlertTitle>
              <AlertDescription>
                Se o e-mail estiver cadastrado, o link chega em instantes. Pedir
                outro link invalida o anterior.
              </AlertDescription>
            </Alert>
          ) : (
            <form
              id="forgot"
              onSubmit={async (e) => {
                e.preventDefault();
                const email = String(
                  new FormData(e.currentTarget).get('email'),
                );
                await request({ variables: { email } });
                setSent(true);
              }}
            >
              <Field>
                <FieldLabel htmlFor="email">E-mail</FieldLabel>
                <Input id="email" name="email" type="email" required />
              </Field>
            </form>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          {sent ? null : (
            <Button
              type="submit"
              form="forgot"
              className="w-full"
              disabled={loading}
            >
              Enviar link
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
