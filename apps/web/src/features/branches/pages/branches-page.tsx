import { useMutation, useQuery } from '@apollo/client/react';
import {
  BranchesDocument,
  BranchGroupsDocument,
  CreateBranchDocument,
  SetBranchActiveDocument,
  UpdateBranchDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { CrudPage } from '@/components/crud-page';
import { formatCnpj } from '@/lib/format';
import { errorMessage, fieldErrors } from '@/lib/graphql-errors';
import { useNextCode } from '@/lib/use-next-code';

type Row = {
  id: string;
  code: number;
  name: string;
  cnpj: string | null;
  zipCode: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  groupId: string | null;
  active: boolean;
  group?: { name: string } | null;
};

const ADDRESS_KEYS = [
  'zipCode',
  'street',
  'number',
  'complement',
  'district',
  'city',
  'state',
] as const;

export const addressLine = (
  r: Partial<Record<(typeof ADDRESS_KEYS)[number], string | null>>,
) =>
  [
    [r.street, r.number].filter(Boolean).join(', '),
    r.district,
    [r.city, r.state].filter(Boolean).join('/'),
  ]
    .filter(Boolean)
    .join(' — ');

export const BranchesPage = () => {
  const { data, loading } = useQuery(BranchesDocument, {
    variables: { status: 'ALL' },
  });
  const { data: groups } = useQuery(BranchGroupsDocument);
  const refetchQueries = [BranchesDocument];
  const [create] = useMutation(CreateBranchDocument, { refetchQueries });
  const [update] = useMutation(UpdateBranchDocument, { refetchQueries });
  const [setActive] = useMutation(SetBranchActiveDocument);
  const nextCode = useNextCode('BRANCH');

  return (
    <CrudPage<Row & Record<string, unknown>>
      title="Filiais"
      entityLabel="filial"
      description="Cada filial tem estoque, clientes e usuários próprios."
      loading={loading}
      rows={(data?.branches ?? []) as (Row & Record<string, unknown>)[]}
      searchText={(r) => `${r.code} ${r.name} ${r.city ?? ''}`}
      columns={[
        {
          header: 'Código',
          cell: (r) => r.code,
          className: 'w-20 tabular-nums',
        },
        {
          header: 'Filial',
          cell: (r) => (
            <div>
              <p className="font-medium">{r.name}</p>
              <p className="text-xs text-muted-foreground">{addressLine(r)}</p>
            </div>
          ),
        },
        {
          header: 'CNPJ',
          cell: (r) => (r.cnpj ? formatCnpj(r.cnpj) : '—'),
          className: 'hidden md:table-cell',
        },
        { header: 'Grupo', cell: (r) => r.group?.name ?? '—' },
      ]}
      fields={[
        {
          key: 'code',
          label: 'Código',
          type: 'number',
          required: true,
          readOnly: (isNew) => !isNew,
        },
        { key: 'name', label: 'Nome', required: true },
        { key: 'cnpj', label: 'CNPJ', hint: 'Opcional.' },
        {
          key: 'groupId',
          label: 'Grupo',
          type: 'select',
          options: [
            { value: '', label: 'Sem grupo' },
            ...(groups?.branchGroups ?? []).map((g) => ({
              value: g.id,
              label: g.name,
            })),
          ],
        },
        { key: 'zipCode', label: 'CEP', type: 'cep' },
        { key: 'street', label: 'Logradouro' },
        { key: 'number', label: 'Número' },
        { key: 'complement', label: 'Complemento' },
        { key: 'district', label: 'Bairro' },
        { key: 'city', label: 'Cidade' },
        { key: 'state', label: 'UF' },
      ]}
      newItem={async () => ({
        id: '',
        code: await nextCode(),
        name: '',
        cnpj: '',
        zipCode: '',
        street: '',
        number: '',
        complement: '',
        district: '',
        city: '',
        state: '',
        groupId: null,
        active: true,
      })}
      onSave={async (item, isNew) => {
        const input = {
          code: Number(item.code),
          name: item.name,
          cnpj: item.cnpj || null,
          groupId: item.groupId || null,
          ...Object.fromEntries(ADDRESS_KEYS.map((k) => [k, item[k] || null])),
        };
        try {
          if (isNew) await create({ variables: { input } });
          else await update({ variables: { id: item.id, input } });
          toast.success('Filial salva.');
          return true;
        } catch (err) {
          return fieldErrors(err);
        }
      }}
      onToggleActive={async (row) => {
        try {
          await setActive({ variables: { id: row.id, active: !row.active } });
          toast.success(
            row.active
              ? 'Filial desativada. Só ADMIN e super admin entram nela; pedidos e reservas ficam como estão.'
              : 'Filial reativada.',
          );
        } catch (err) {
          toast.error(errorMessage(err));
        }
      }}
    />
  );
};
