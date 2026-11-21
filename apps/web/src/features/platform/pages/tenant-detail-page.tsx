import { useMutation, useQuery } from '@apollo/client/react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { isValidCnpj, isValidCpf } from 'shared';
import {
  CreateTenantAdminDocument,
  SetTenantAdminActiveDocument,
  TenantDetailDocument,
  UpdateTenantDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { ActiveBadge, PageHeader } from '@/components/common';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { formatCnpj } from '@/lib/format';
import {
  errorMessage,
  type FieldErrors,
  fieldErrors,
} from '@/lib/graphql-errors';

export const TenantDetailPage = () => {
  const { id = '' } = useParams();
  const { data } = useQuery(TenantDetailDocument, { variables: { id } });
  const refetchQueries = [TenantDetailDocument];
  const [update, { loading: saving }] = useMutation(UpdateTenantDocument);
  const [createAdmin, { loading: creating }] = useMutation(
    CreateTenantAdminDocument,
    {
      refetchQueries,
    },
  );
  const [setActive] = useMutation(SetTenantAdminActiveDocument);
  const tenant = data?.tenant;
  const [form, setForm] = useState({ legalName: '', tradeName: '', cnpj: '' });
  const [admin, setAdmin] = useState({ name: '', email: '', cpf: '' });
  const [adminErrors, setAdminErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (tenant)
      setForm({
        legalName: tenant.legalName,
        tradeName: tenant.tradeName,
        cnpj: formatCnpj(tenant.cnpj),
      });
  }, [tenant]);

  if (!tenant) return null;

  return (
    <>
      <PageHeader
        title={tenant.tradeName}
        description={
          <Link to="/plataforma/empresas" className="hover:underline">
            ← Empresas
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader>
            <CardTitle>Dados da empresa</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="legalName">Razão social</FieldLabel>
                <Input
                  id="legalName"
                  value={form.legalName}
                  onChange={(e) =>
                    setForm({ ...form, legalName: e.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tradeName">Nome fantasia</FieldLabel>
                <Input
                  id="tradeName"
                  value={form.tradeName}
                  onChange={(e) =>
                    setForm({ ...form, tradeName: e.target.value })
                  }
                />
              </Field>
              <Field data-invalid={!isValidCnpj(form.cnpj) ? true : undefined}>
                <FieldLabel htmlFor="cnpj">CNPJ</FieldLabel>
                <Input
                  id="cnpj"
                  value={form.cnpj}
                  onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                />
                {!isValidCnpj(form.cnpj) ? (
                  <FieldError>CNPJ inválido.</FieldError>
                ) : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="subdomain">Subdomínio</FieldLabel>
                <Input
                  id="subdomain"
                  value={tenant.subdomain}
                  readOnly
                  className="bg-muted"
                />
                <FieldDescription>
                  Bloqueado: trocar mudaria a origem do app (PWA, push e pedidos
                  offline seriam perdidos).
                </FieldDescription>
              </Field>
            </FieldGroup>
          </CardContent>
          <CardFooter>
            <Button
              disabled={
                saving ||
                !form.legalName ||
                !form.tradeName ||
                !isValidCnpj(form.cnpj)
              }
              onClick={async () => {
                await update({ variables: { input: { id, ...form } } });
                toast.success('Dados salvos.');
              }}
            >
              Salvar
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Administradores (ADMIN)</CardTitle>
            <CardDescription>
              Só o super admin cria e desativa ADMINs. A empresa precisa ter
              sempre pelo menos 1 ADMIN ativo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Table>
              <TableBody>
                {tenant.admins.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <p className="font-medium">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.email}</p>
                    </TableCell>
                    <TableCell>
                      <ActiveBadge active={a.active} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            await setActive({
                              variables: {
                                tenantId: id,
                                userId: a.id,
                                active: !a.active,
                              },
                            });
                            toast.success(
                              a.active
                                ? 'ADMIN desativado.'
                                : 'ADMIN reativado.',
                            );
                          } catch (err) {
                            toast.error(errorMessage(err));
                          }
                        }}
                      >
                        {a.active ? 'Desativar' : 'Reativar'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <form
              className="rounded-lg border p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminErrors({});
                try {
                  await createAdmin({
                    variables: { input: { tenantId: id, ...admin } },
                  });
                  toast.success(
                    'ADMIN criado. Ele recebe um e-mail para definir a senha (link vale 72 h).',
                  );
                  setAdmin({ name: '', email: '', cpf: '' });
                } catch (err) {
                  setAdminErrors(fieldErrors(err));
                }
              }}
            >
              <p className="mb-3 text-sm font-medium">Novo ADMIN</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  aria-label="Nome"
                  placeholder="Nome"
                  value={admin.name}
                  onChange={(e) => setAdmin({ ...admin, name: e.target.value })}
                />
                <Input
                  aria-label="E-mail"
                  placeholder="E-mail"
                  type="email"
                  value={admin.email}
                  onChange={(e) =>
                    setAdmin({ ...admin, email: e.target.value })
                  }
                />
                <Input
                  aria-label="CPF"
                  placeholder="CPF"
                  value={admin.cpf}
                  onChange={(e) => setAdmin({ ...admin, cpf: e.target.value })}
                />
              </div>
              {admin.cpf && !isValidCpf(admin.cpf) ? (
                <p className="mt-2 text-xs text-destructive">CPF inválido.</p>
              ) : null}
              {adminErrors.email ? (
                <p className="mt-2 text-xs text-destructive">
                  {adminErrors.email}
                </p>
              ) : null}
              <Button
                className="mt-3"
                size="sm"
                type="submit"
                disabled={
                  creating ||
                  !admin.name ||
                  !admin.email ||
                  !isValidCpf(admin.cpf)
                }
              >
                Criar ADMIN
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
};
