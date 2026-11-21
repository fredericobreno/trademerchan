import { useMutation, useQuery } from '@apollo/client/react';
import { HistoryIcon } from 'lucide-react';
import { Link } from 'react-router';
import { roleAtLeast, UFS } from 'shared';
import {
  type ClientFieldsFragment,
  ClientsDocument,
  CreateClientDocument,
  SetClientActiveDocument,
  UpdateClientDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { CrudPage } from '@/components/crud-page';
import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth';
import { formatCnpj } from '@/lib/format';
import { errorMessage, fieldErrors } from '@/lib/graphql-errors';
import { useNextCode } from '@/lib/use-next-code';

type Row = ClientFieldsFragment & Record<string, unknown>;

const INPUT_KEYS = [
  'cnpj',
  'legalName',
  'tradeName',
  'zipCode',
  'street',
  'number',
  'complement',
  'district',
  'city',
  'state',
  'contactName',
  'phone',
  'email',
] as const;

export const ClientsPage = () => {
  const session = useSession();
  const canManage = session.role
    ? roleAtLeast(session.role, 'BRANCH_ADMIN')
    : false;
  const { data, loading } = useQuery(ClientsDocument, {
    variables: { status: 'ALL' },
  });
  const [create] = useMutation(CreateClientDocument, {
    refetchQueries: [ClientsDocument],
  });
  const [update] = useMutation(UpdateClientDocument);
  const [setActive] = useMutation(SetClientActiveDocument);
  const nextCode = useNextCode('CLIENT');

  return (
    <CrudPage<Row>
      title="Clientes"
      entityLabel="cliente"
      description={
        canManage
          ? 'Clientes desta filial. Um CNPJ só pode estar em uma filial da empresa, e o cliente não muda de filial.'
          : 'Clientes da filial. Só o admin da filial cadastra clientes.'
      }
      loading={loading}
      rows={(data?.clients ?? []) as Row[]}
      canCreate={canManage}
      canEdit={() => canManage}
      searchText={(r) =>
        `${r.code} ${r.tradeName ?? ''} ${r.legalName} ${r.cnpj}`
      }
      rowActions={(r) => (
        <Button asChild variant="ghost" size="icon-sm" aria-label="Histórico">
          <Link to={`/clientes/${r.id}`}>
            <HistoryIcon />
          </Link>
        </Button>
      )}
      columns={[
        {
          header: 'Código',
          cell: (r) => r.code,
          className: 'w-20 tabular-nums',
        },
        {
          header: 'Cliente',
          cell: (r) => (
            <Link to={`/clientes/${r.id}`} className="block hover:underline">
              <p className="font-medium">{r.tradeName || r.legalName}</p>
              <p className="text-xs text-muted-foreground">{r.legalName}</p>
            </Link>
          ),
        },
        {
          header: 'CNPJ',
          cell: (r) => formatCnpj(r.cnpj),
          className: 'hidden tabular-nums md:table-cell',
        },
        {
          header: 'Cidade',
          cell: (r) => [r.city, r.state].filter(Boolean).join('/') || '—',
          className: 'hidden sm:table-cell',
        },
      ]}
      fields={[
        {
          key: 'code',
          label: 'Código',
          type: 'number',
          required: true,
          readOnly: (isNew) => !isNew,
        },
        {
          key: 'cnpj',
          label: 'CNPJ',
          required: true,
          placeholder: '00.000.000/0000-00',
        },
        { key: 'legalName', label: 'Razão social', required: true, full: true },
        { key: 'tradeName', label: 'Nome fantasia', full: true },
        {
          key: 'zipCode',
          label: 'CEP',
          type: 'cep',
          hint: 'Preenche o endereço automaticamente.',
        },
        { key: 'street', label: 'Logradouro' },
        { key: 'number', label: 'Número' },
        { key: 'complement', label: 'Complemento' },
        { key: 'district', label: 'Bairro' },
        { key: 'city', label: 'Cidade' },
        {
          key: 'state',
          label: 'UF',
          type: 'select',
          options: UFS.map((u) => ({ value: u, label: u })),
        },
        { key: 'contactName', label: 'Contato (nome)' },
        { key: 'phone', label: 'Telefone' },
        { key: 'email', label: 'E-mail', type: 'email' },
      ]}
      newItem={async () =>
        ({
          id: '',
          code: await nextCode(),
          branchId: session.branchId ?? '',
          active: true,
          ...Object.fromEntries(INPUT_KEYS.map((k) => [k, ''])),
        }) as Row
      }
      onSave={async (item, isNew) => {
        const input = {
          code: Number(item.code),
          ...Object.fromEntries(INPUT_KEYS.map((k) => [k, item[k] || null])),
        } as { code: number; cnpj: string; legalName: string };
        try {
          if (isNew) await create({ variables: { input } });
          else await update({ variables: { id: item.id, input } });
          toast.success('Cliente salvo.');
          return true;
        } catch (err) {
          return fieldErrors(err);
        }
      }}
      onToggleActive={
        canManage
          ? async (row) => {
              try {
                await setActive({
                  variables: { id: row.id, active: !row.active },
                });
                toast.success(
                  row.active ? 'Cliente desativado.' : 'Cliente reativado.',
                );
              } catch (err) {
                toast.error(errorMessage(err));
              }
            }
          : undefined
      }
    />
  );
};
