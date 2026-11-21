import { useMutation, useQuery } from '@apollo/client/react';
import { ExternalLinkIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { isValidCnpj, isValidSubdomain } from 'shared';
import {
  CreateTenantDocument,
  DeleteTenantDocument,
  OpenTenantDocument,
  ReactivateTenantDocument,
  SuspendTenantDocument,
  TenantsDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCnpj } from '@/lib/format';
import { type FieldErrors, fieldErrors } from '@/lib/graphql-errors';

const EMPTY = { legalName: '', tradeName: '', cnpj: '', subdomain: '' };

export const TenantsPage = () => {
  const navigate = useNavigate();
  const { data, loading } = useQuery(TenantsDocument);
  const refetchQueries = [TenantsDocument];
  const [create, { loading: creatingBusy }] = useMutation(
    CreateTenantDocument,
    {
      refetchQueries,
    },
  );
  const [suspend] = useMutation(SuspendTenantDocument);
  const [reactivate] = useMutation(ReactivateTenantDocument);
  const [remove] = useMutation(DeleteTenantDocument, { refetchQueries });
  const [openTenant] = useMutation(OpenTenantDocument);
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const subdomainHint =
    form?.subdomain && !isValidSubdomain(form.subdomain)
      ? 'Use letras minúsculas, números e hífen (3 a 63), sem hífen no início ou fim. admin, www e api são reservados.'
      : errors.subdomain;

  return (
    <>
      <PageHeader
        title="Empresas"
        description="Cada empresa é um tenant, com subdomínio e white-label próprios."
        actions={
          <Button
            onClick={() => {
              setErrors({});
              setForm(EMPTY);
            }}
          >
            <PlusIcon data-icon="inline-start" />
            Nova empresa
          </Button>
        }
      />
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Empresa</TableHead>
              <TableHead className="hidden md:table-cell">CNPJ</TableHead>
              <TableHead>Subdomínio</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !data ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
                  Carregando…
                </TableCell>
              </TableRow>
            ) : null}
            {data?.tenants.map((t) => (
              <TableRow key={t.id}>
                <TableCell>
                  <Link
                    to={`/plataforma/empresas/${t.id}`}
                    className="font-medium hover:underline"
                  >
                    {t.tradeName}
                  </Link>
                  <p className="text-xs text-muted-foreground">{t.legalName}</p>
                </TableCell>
                <TableCell className="hidden tabular-nums md:table-cell">
                  {formatCnpj(t.cnpj)}
                </TableCell>
                <TableCell>
                  <code className="text-xs">{t.subdomain}</code>
                </TableCell>
                <TableCell>
                  {t.status === 'ACTIVE' ? (
                    <Badge variant="outline">Ativa</Badge>
                  ) : (
                    <Badge variant="destructive">Suspensa</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={t.status === 'SUSPENDED'}
                      onClick={async () => {
                        const res = await openTenant({
                          variables: { id: t.id },
                        });
                        const url = res.data?.openTenant.url;
                        if (url) window.location.assign(url);
                      }}
                    >
                      <ExternalLinkIcon data-icon="inline-start" />
                      Abrir
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        if (t.status === 'ACTIVE') {
                          await suspend({ variables: { id: t.id } });
                          toast.success(
                            'Empresa suspensa. Ninguém consegue entrar nem operar.',
                          );
                        } else {
                          await reactivate({ variables: { id: t.id } });
                          toast.success('Empresa reativada.');
                        }
                      }}
                    >
                      {t.status === 'ACTIVE' ? 'Suspender' : 'Reativar'}
                    </Button>
                    <DeleteTenant
                      name={t.tradeName}
                      subdomain={t.subdomain}
                      onConfirm={async () => {
                        await remove({ variables: { id: t.id } });
                        toast.success('Empresa excluída.');
                      }}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={form !== null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Nova empresa</DialogTitle>
            <DialogDescription>
              Depois de criar, cadastre o primeiro ADMIN da empresa.
            </DialogDescription>
          </DialogHeader>
          {form ? (
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field
                className="sm:col-span-2"
                data-invalid={errors.legalName ? true : undefined}
              >
                <FieldLabel htmlFor="legalName">Razão social *</FieldLabel>
                <Input
                  id="legalName"
                  value={form.legalName}
                  onChange={(e) =>
                    setForm({ ...form, legalName: e.target.value })
                  }
                />
                {errors.legalName ? (
                  <FieldError>{errors.legalName}</FieldError>
                ) : null}
              </Field>
              <Field>
                <FieldLabel htmlFor="tradeName">Nome fantasia *</FieldLabel>
                <Input
                  id="tradeName"
                  value={form.tradeName}
                  onChange={(e) =>
                    setForm({ ...form, tradeName: e.target.value })
                  }
                />
              </Field>
              <Field
                data-invalid={
                  form.cnpj && !isValidCnpj(form.cnpj) ? true : undefined
                }
              >
                <FieldLabel htmlFor="cnpj">CNPJ *</FieldLabel>
                <Input
                  id="cnpj"
                  value={form.cnpj}
                  placeholder="00.000.000/0000-00"
                  onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                />
                {form.cnpj && !isValidCnpj(form.cnpj) ? (
                  <FieldError>CNPJ inválido.</FieldError>
                ) : null}
              </Field>
              <Field
                className="sm:col-span-2"
                data-invalid={subdomainHint ? true : undefined}
              >
                <FieldLabel htmlFor="subdomain">Subdomínio *</FieldLabel>
                <Input
                  id="subdomain"
                  value={form.subdomain}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      subdomain: e.target.value.toLowerCase(),
                    })
                  }
                />
                {subdomainHint ? (
                  <FieldError>{subdomainHint}</FieldError>
                ) : (
                  <FieldDescription>
                    Não pode ser alterado depois de criado.
                  </FieldDescription>
                )}
              </Field>
            </FieldGroup>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button
              disabled={
                creatingBusy ||
                !form?.legalName ||
                !form.tradeName ||
                !isValidCnpj(form.cnpj) ||
                !isValidSubdomain(form.subdomain)
              }
              onClick={async () => {
                if (!form) return;
                try {
                  const res = await create({ variables: { input: form } });
                  toast.success('Empresa criada.');
                  setForm(null);
                  const id = res.data?.createTenant.id;
                  if (id) navigate(`/plataforma/empresas/${id}`);
                } catch (err) {
                  setErrors(fieldErrors(err));
                }
              }}
            >
              Criar empresa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

/** Delete with typed confirmation of the subdomain. */
const DeleteTenant = ({
  name,
  subdomain,
  onConfirm,
}: {
  name: string;
  subdomain: string;
  onConfirm: () => Promise<void>;
}) => {
  const [typed, setTyped] = useState('');
  return (
    <AlertDialog onOpenChange={() => setTyped('')}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-destructive">
          Excluir
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            A empresa some do app e ninguém mais acessa. A exclusão é lógica:
            dados e imagens são mantidos. Digite <b>{subdomain}</b> para
            confirmar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          aria-label="Confirmação"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={typed !== subdomain}
            onClick={() => void onConfirm()}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
