import { useMutation, useQuery } from '@apollo/client/react';
import { PlusIcon, SearchIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import {
  BRANCH_ROLES,
  type BranchRole,
  isValidCpf,
  ROLE_LABEL,
  type Role,
  roleBelow,
} from 'shared';
import {
  ActiveBranchOptionsDocument,
  CreateUserDocument,
  RemoveUserFromBranchDocument,
  SetUserActiveDocument,
  UpdateUserDocument,
  type UserFieldsFragment,
  UsersDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { ActiveBadge, PageHeader, RuleNote } from '@/components/common';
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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useSession } from '@/features/auth';
import { formatCpf } from '@/lib/format';
import {
  errorMessage,
  type FieldErrors,
  fieldErrors,
} from '@/lib/graphql-errors';
import { useNextCode } from '@/lib/use-next-code';
import { cn } from '@/lib/utils';

type Draft = {
  id: string;
  code: number;
  name: string;
  email: string;
  cpf: string;
  memberships: { branchId: string; role: BranchRole }[];
  canEditAccount: boolean;
};

export const UsersPage = () => {
  const session = useSession();
  const scope = session.branchId ? 'branch' : 'company';
  const branchId = session.branchId;
  const actor = (session.role ?? 'OPERATOR') as Role;
  const [search, setSearch] = useState('');
  const { data, loading } = useQuery(UsersDocument, {
    variables: { search: search || null },
  });
  const { data: branchData } = useQuery(ActiveBranchOptionsDocument, {
    skip: scope === 'branch',
  });
  const [setActive] = useMutation(SetUserActiveDocument);
  const [remove] = useMutation(RemoveUserFromBranchDocument);
  const nextCode = useNextCode('USER');
  const [editing, setEditing] = useState<{
    draft: Draft;
    isNew: boolean;
  } | null>(null);
  const assignable = BRANCH_ROLES.filter((r) => roleBelow(r, actor));

  const openNew = async () =>
    setEditing({
      isNew: true,
      draft: {
        id: '',
        code: await nextCode(),
        name: '',
        email: '',
        cpf: '',
        memberships: branchId ? [{ branchId, role: 'OPERATOR' }] : [],
        canEditAccount: true,
      },
    });

  const openEdit = (u: UserFieldsFragment) =>
    setEditing({
      isNew: false,
      draft: {
        id: u.id,
        code: u.code,
        name: u.name,
        email: u.email,
        cpf: formatCpf(u.cpf),
        memberships: u.memberships
          .filter((m) => scope === 'company' || m.branchId === branchId)
          .map((m) => ({ branchId: m.branchId, role: m.role as BranchRole })),
        canEditAccount: u.canEditAccount,
      },
    });

  return (
    <>
      <PageHeader
        title={
          scope === 'company' ? 'Usuários da empresa' : 'Usuários da filial'
        }
        description={
          scope === 'company'
            ? 'O ADMIN gerencia admins de filial, back office e vendedores. ADMINs são gerenciados pelo super admin.'
            : 'Você gerencia back office e vendedores desta filial.'
        }
        actions={
          <Button onClick={() => void openNew()}>
            <PlusIcon data-icon="inline-start" />
            Novo usuário
          </Button>
        }
      />
      {scope === 'branch' ? (
        <div className="mb-4">
          <RuleNote>
            E-mail que já existe na empresa: o usuário é vinculado a esta
            filial. Nome, e-mail, CPF e desativação são da conta: só dá para
            alterar se o usuário tiver papel abaixo do seu em todas as filiais.
            Removido de todas as filiais, ele não consegue entrar.
          </RuleNote>
        </div>
      ) : null}
      <InputGroup className="mb-4 sm:max-w-xs">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          placeholder="Buscar por código, nome ou e-mail"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </InputGroup>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Código</TableHead>
              <TableHead>Usuário</TableHead>
              <TableHead>Filiais e papéis</TableHead>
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
            {data?.users.map((u) => (
              <TableRow key={u.id} className={cn(!u.active && 'opacity-60')}>
                <TableCell className="tabular-nums">{u.code}</TableCell>
                <TableCell>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {u.isAdmin ? <Badge>Admin (empresa)</Badge> : null}
                    {u.memberships.map((m) => (
                      <Badge
                        key={m.branchId}
                        variant={
                          m.branchId === branchId ? 'default' : 'outline'
                        }
                      >
                        {m.branchName}: {ROLE_LABEL[m.role as Role]}
                      </Badge>
                    ))}
                    {!u.isAdmin && u.memberships.length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Sem filial (não consegue entrar)
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <ActiveBadge active={u.active} />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {u.canManage ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEdit(u)}
                      >
                        Editar
                      </Button>
                    ) : null}
                    {scope === 'branch' && u.canManage && branchId ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            await remove({
                              variables: { userId: u.id, branchId },
                            });
                            toast.success('Usuário removido da filial.');
                          } catch (err) {
                            toast.error(errorMessage(err));
                          }
                        }}
                      >
                        Remover da filial
                      </Button>
                    ) : null}
                    {u.canEditAccount ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            await setActive({
                              variables: { id: u.id, active: !u.active },
                            });
                            toast.success(
                              u.active
                                ? 'Usuário desativado. A sessão dele cai na próxima ação.'
                                : 'Usuário reativado.',
                            );
                          } catch (err) {
                            toast.error(errorMessage(err));
                          }
                        }}
                      >
                        {u.active ? 'Desativar' : 'Reativar'}
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editing ? (
        <UserDialog
          key={editing.draft.id || 'new'}
          initial={editing.draft}
          isNew={editing.isNew}
          scope={scope}
          assignable={assignable}
          branches={
            scope === 'company'
              ? (branchData?.branches ?? [])
              : session.branches.filter((b) => b.id === branchId)
          }
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
};

const UserDialog = ({
  initial,
  isNew,
  scope,
  assignable,
  branches,
  onClose,
}: {
  initial: Draft;
  isNew: boolean;
  scope: 'company' | 'branch';
  assignable: BranchRole[];
  branches: { id: string; name: string }[];
  onClose: () => void;
}) => {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const refetchQueries = [UsersDocument];
  const [create, { loading: creating }] = useMutation(CreateUserDocument, {
    refetchQueries,
  });
  const [update, { loading: updating }] = useMutation(UpdateUserDocument, {
    refetchQueries,
  });
  const accountEditable = isNew || draft.canEditAccount;
  const setMembership = (
    i: number,
    patch: Partial<Draft['memberships'][number]>,
  ) =>
    setDraft({
      ...draft,
      memberships: draft.memberships.map((m, j) =>
        j === i ? { ...m, ...patch } : m,
      ),
    });

  const save = async () => {
    setErrors({});
    const input = {
      code: Number(draft.code),
      name: draft.name,
      email: draft.email,
      cpf: draft.cpf,
      memberships: draft.memberships,
    };
    try {
      if (isNew) await create({ variables: { input } });
      else await update({ variables: { id: draft.id, input } });
      toast.success(
        isNew
          ? 'Usuário salvo. Se for novo, ele recebe um e-mail para definir a senha (link vale 72 h).'
          : 'Usuário salvo.',
      );
      onClose();
    } catch (err) {
      const fields = fieldErrors(err);
      setErrors(fields);
      if (Object.keys(fields).length === 0) toast.error(errorMessage(err));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Novo usuário' : 'Editar usuário'}</DialogTitle>
          <DialogDescription>
            O usuário entra com e-mail e senha. Pode ter papéis diferentes em
            cada filial.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={errors.code ? true : undefined}>
            <FieldLabel htmlFor="u-code">Código *</FieldLabel>
            <Input
              id="u-code"
              type="number"
              value={draft.code}
              readOnly={!isNew}
              className={cn(!isNew && 'bg-muted')}
              onChange={(e) =>
                setDraft({ ...draft, code: Number(e.target.value) })
              }
            />
            {errors.code ? <FieldError>{errors.code}</FieldError> : null}
          </Field>
          <Field
            data-invalid={
              draft.cpf && !isValidCpf(draft.cpf) ? true : undefined
            }
          >
            <FieldLabel htmlFor="u-cpf">CPF *</FieldLabel>
            <Input
              id="u-cpf"
              value={draft.cpf}
              readOnly={!accountEditable}
              className={cn(!accountEditable && 'bg-muted')}
              onChange={(e) => setDraft({ ...draft, cpf: e.target.value })}
            />
            {draft.cpf && !isValidCpf(draft.cpf) ? (
              <FieldError>CPF inválido.</FieldError>
            ) : null}
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="u-name">Nome *</FieldLabel>
            <Input
              id="u-name"
              value={draft.name}
              readOnly={!accountEditable}
              className={cn(!accountEditable && 'bg-muted')}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field
            className="sm:col-span-2"
            data-invalid={errors.email ? true : undefined}
          >
            <FieldLabel htmlFor="u-email">E-mail *</FieldLabel>
            <Input
              id="u-email"
              type="email"
              value={draft.email}
              readOnly={!accountEditable}
              className={cn(!accountEditable && 'bg-muted')}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
            />
            {errors.email ? <FieldError>{errors.email}</FieldError> : null}
            {!accountEditable ? (
              <FieldDescription>
                Este usuário tem papel igual ou acima do seu em outra filial:
                nome, e-mail e CPF não podem ser alterados por você.
              </FieldDescription>
            ) : null}
          </Field>
        </FieldGroup>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">
            {scope === 'company' ? 'Filiais e papéis' : 'Papel nesta filial'}
          </p>
          {draft.memberships.map((m, i) => (
            <div key={m.branchId} className="flex items-center gap-2">
              <Select
                value={m.branchId}
                disabled={scope === 'branch'}
                onValueChange={(v) => setMembership(i, { branchId: v })}
              >
                <SelectTrigger className="flex-1" aria-label="Filial">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem
                      key={b.id}
                      value={b.id}
                      disabled={draft.memberships.some(
                        (x, j) => j !== i && x.branchId === b.id,
                      )}
                    >
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={m.role}
                onValueChange={(v) =>
                  setMembership(i, { role: v as BranchRole })
                }
              >
                <SelectTrigger className="w-44" aria-label="Papel">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {assignable.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {scope === 'company' ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Remover filial"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      memberships: draft.memberships.filter((_, j) => j !== i),
                    })
                  }
                >
                  <Trash2Icon />
                </Button>
              ) : null}
            </div>
          ))}
          {errors.memberships ? (
            <p className="text-xs text-destructive">{errors.memberships}</p>
          ) : null}
          {scope === 'company' ? (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => {
                const free = branches.find(
                  (b) => !draft.memberships.some((m) => m.branchId === b.id),
                );
                if (!free) return;
                setDraft({
                  ...draft,
                  memberships: [
                    ...draft.memberships,
                    { branchId: free.id, role: 'OPERATOR' },
                  ],
                });
              }}
            >
              <PlusIcon data-icon="inline-start" />
              Adicionar filial
            </Button>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={
              creating ||
              updating ||
              !draft.name ||
              !draft.email ||
              !isValidCpf(draft.cpf)
            }
            onClick={() => void save()}
          >
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
