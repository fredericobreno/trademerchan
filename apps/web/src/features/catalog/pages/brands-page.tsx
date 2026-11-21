import { useMutation, useQuery } from '@apollo/client/react';
import {
  BrandsDocument,
  CreateBrandDocument,
  SetBrandActiveDocument,
  UpdateBrandDocument,
} from 'shared/web';
import { toast } from 'sonner';
import { RuleNote, ScopeBadge } from '@/components/common';
import { CrudPage } from '@/components/crud-page';
import { useSession } from '@/features/auth';
import { errorMessage, fieldErrors } from '@/lib/graphql-errors';
import { useNextCode } from '@/lib/use-next-code';

type Row = {
  id: string;
  code: number;
  name: string;
  imageKey: string | null;
  imageUrl: string | null;
  branchName: string | null;
  active: boolean;
  editable: boolean;
};

export const BrandsPage = () => {
  const session = useSession();
  const company = session.branchId === null;
  const { data, loading } = useQuery(BrandsDocument, {
    variables: { status: 'ALL' },
  });
  const [create] = useMutation(CreateBrandDocument, {
    refetchQueries: [BrandsDocument],
  });
  const [update] = useMutation(UpdateBrandDocument);
  const [setActive] = useMutation(SetBrandActiveDocument);
  const nextCode = useNextCode('BRAND');

  return (
    <CrudPage<Row & Record<string, unknown>>
      title={company ? 'Marcas da empresa' : 'Marcas da filial'}
      entityLabel="marca"
      description={
        company
          ? 'Marcas usadas pelos produtos da empresa e das filiais.'
          : 'Marcas da empresa aparecem aqui, mas só o ADMIN as altera.'
      }
      note={
        <RuleNote>
          Desativar uma marca esconde também os produtos dela na criação de
          pedidos. O saldo continua.
        </RuleNote>
      }
      loading={loading}
      rows={(data?.brands ?? []) as (Row & Record<string, unknown>)[]}
      searchText={(r) => `${r.code} ${r.name}`}
      canEdit={(r) => r.editable}
      columns={[
        {
          header: 'Código',
          cell: (r) => r.code,
          className: 'w-20 tabular-nums',
        },
        {
          header: 'Marca',
          cell: (r) => (
            <div className="flex items-center gap-2">
              {r.imageUrl ? (
                <img
                  src={r.imageUrl}
                  alt=""
                  className="size-8 rounded object-cover"
                />
              ) : null}
              <span className="font-medium">{r.name}</span>
            </div>
          ),
        },
        ...(company
          ? []
          : [
              {
                header: 'Nível',
                cell: (r: Row) => <ScopeBadge branchName={r.branchName} />,
              },
            ]),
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
        {
          key: 'imageKey',
          label: 'Imagem',
          type: 'image',
          uploadKind: 'BRAND_IMAGE',
        },
      ]}
      newItem={async () => ({
        id: '',
        code: await nextCode(),
        name: '',
        imageKey: null,
        imageUrl: null,
        branchName: null,
        active: true,
        editable: true,
      })}
      onSave={async (item, isNew) => {
        const input = {
          code: Number(item.code),
          name: item.name,
          imageKey: item.imageKey,
        };
        try {
          if (isNew) await create({ variables: { input } });
          else await update({ variables: { id: item.id, input } });
          toast.success('Marca salva.');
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
              ? 'Marca desativada. Os produtos dela somem da criação de pedidos.'
              : 'Marca reativada.',
          );
        } catch (err) {
          toast.error(errorMessage(err));
        }
      }}
    />
  );
};
